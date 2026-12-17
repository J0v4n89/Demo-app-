"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AssignmentDTO, CourseDTO, ReportDTO, SubmissionSummaryDTO } from "@/types";
import { apiGet, apiUpload, apiPatchForm, errorMessage } from "@/lib/api-client";
import { useMe } from "@/lib/use-me";
import { formatDeadlineBelgrade } from "@/lib/time";
import { generateReportPdf } from "@/lib/report-pdf";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { SubmissionStatusBadge, ScanStatusBadge } from "@/components/ui/StatusBadge";

type Tab = "assignments" | "works" | "courses";

export function StudentPanel() {
  const router = useRouter();
  const { user, loading: meLoading } = useMe();

  const [tab, setTab] = useState<Tab>("assignments");
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [assignments, setAssignments] = useState<AssignmentDTO[]>([]);
  const [works, setWorks] = useState<SubmissionSummaryDTO[]>([]);
  const [serverNow, setServerNow] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, a, w] = await Promise.all([
        apiGet<CourseDTO[]>("/api/courses"),
        fetch("/api/assignments").then(async (r) => {
          const raw = await r.json();
          if (raw?.meta?.serverNow) setServerNow(raw.meta.serverNow as string);
          return raw.data as AssignmentDTO[];
        }),
        apiGet<SubmissionSummaryDTO[]>("/api/submissions"),
      ]);
      setCourses(c);
      setAssignments(a);
      setWorks(w);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (meLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "STUDENT") {
      router.replace("/" + user.role.toLowerCase());
      return;
    }
    load();
  }, [meLoading, user, router, load]);

  const waiting = useMemo(() => assignments.filter((a) => a.derivedStatus === "WAITING").length, [assignments]);
  const avgGrade = useMemo(() => {
    const graded = works.filter((w) => w.grade != null);
    if (graded.length === 0) return null;
    return graded.reduce((sum, w) => sum + (w.grade as number), 0) / graded.length;
  }, [works]);

  if (meLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar user={user} />
      <main className="mx-auto max-w-[1200px] px-4 py-6">
        <h1 className="page-title">Zdravo, {user?.firstName}</h1>
        <p className="page-subtitle">Studentski panel</p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Moji predmeti" value={courses.length} />
          <StatCard label="Čeka predaju" value={waiting} />
          <StatCard
            label="Prosečna ocena radova"
            value={avgGrade === null ? "—" : avgGrade.toFixed(2)}
            sub="računato samo iz ocenjenih radova"
          />
        </div>

        {error && (
          <div className="mt-4">
            <Alert kind="error">{error}</Alert>
          </div>
        )}

        <div className="tabs mt-6">
          <button className={`tab ${tab === "assignments" ? "tab-active" : ""}`} onClick={() => setTab("assignments")}>
            Zadaci
          </button>
          <button className={`tab ${tab === "works" ? "tab-active" : ""}`} onClick={() => setTab("works")}>
            Moji radovi
          </button>
          <button className={`tab ${tab === "courses" ? "tab-active" : ""}`} onClick={() => setTab("courses")}>
            Moji predmeti
          </button>
        </div>

        {tab === "assignments" && (
          <AssignmentsTab assignments={assignments} courses={courses} serverNow={serverNow} loading={loading} onSubmitted={load} />
        )}
        {tab === "works" && <WorksTab works={works} loading={loading} onChanged={load} />}
        {tab === "courses" && <MyCoursesTab courses={courses} loading={loading} />}
      </main>
    </div>
  );
}

// ---------- countdown ----------

function useServerNow(serverNowIso?: string) {
  const [now, setNow] = useState(() => Date.now());
  const offset = useRef(0);
  useEffect(() => {
    if (serverNowIso) offset.current = new Date(serverNowIso).getTime() - Date.now();
  }, [serverNowIso]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now + offset.current;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Rok je istekao";
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const min = totalMin % 60;
  if (days > 0) return `Preostalo: ${days} dan, ${hours} h, ${min} min`;
  if (hours > 0) return `Preostalo: ${hours} h, ${min} min`;
  return `Preostalo: ${min} min`;
}

// ---------- Zadaci ----------

function AssignmentsTab(props: {
  assignments: AssignmentDTO[];
  courses: CourseDTO[];
  serverNow?: string;
  loading: boolean;
  onSubmitted: () => void;
}) {
  const now = useServerNow(props.serverNow);
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [submitFor, setSubmitFor] = useState<AssignmentDTO | null>(null);

  const filtered = useMemo(() => {
    const list = props.assignments.filter((a) => {
      if (courseFilter && String(a.courseId) !== courseFilter) return false;
      if (statusFilter && a.derivedStatus !== statusFilter) return false;
      if (search && !a.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
    return [...list].sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
  }, [props.assignments, courseFilter, statusFilter, search]);

  if (props.loading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }

  if (props.assignments.length === 0) {
    return (
      <div className="card p-6 text-ink-muted">Još nisi upisan ni na jedan predmet. Kontaktiraj administratora.</div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Select
          label="Predmet"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          placeholder="Svi predmeti"
          options={props.courses.map((c) => ({ value: c.id, label: c.name }))}
        />
        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: "", label: "Svi" },
            { value: "WAITING", label: "Čeka predaju" },
            { value: "MISSED", label: "Nije predato u roku" },
            { value: "SUBMITTED", label: "Predato" },
            { value: "GRADED", label: "Ocenjeno" },
          ]}
        />
        <Input label="Pretraga" placeholder="Naziv zadatka" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((a) => {
          const remaining = new Date(a.deadline).getTime() - now;
          const open = a.derivedStatus === "WAITING" && remaining > 0;
          return (
            <div key={a.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-brand">{a.course.name}</p>
                  <h3 className="mt-0.5 font-semibold text-ink">{a.title}</h3>
                </div>
                <SubmissionStatusBadge status={a.derivedStatus!} />
              </div>
              <p className="mt-2 text-sm text-ink-muted">{a.description}</p>
              <p className="mt-2 text-sm text-ink-muted">
                Nastavnik: {a.course.teacher.firstName} {a.course.teacher.lastName}
              </p>
              <p className="text-sm text-ink-muted">Rok: {formatDeadlineBelgrade(a.deadline)}</p>
              <p className={`text-sm font-medium ${remaining > 0 ? "text-brand" : "text-danger"}`}>
                {formatRemaining(remaining)}
              </p>
              {open && (
                <div className="mt-3">
                  <Button variant="primary" onClick={() => setSubmitFor(a)}>
                    Predaj rad
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {submitFor && (
        <SubmitModal
          assignment={submitFor}
          onClose={() => setSubmitFor(null)}
          onSubmitted={() => {
            setSubmitFor(null);
            props.onSubmitted();
          }}
        />
      )}
    </div>
  );
}

function SubmitModal({
  assignment,
  onClose,
  onSubmitted,
}: {
  assignment: AssignmentDTO;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);

  function pick(f: File | null) {
    setErr("");
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "docx") {
      setErr("Dozvoljeni su samo PDF i DOCX fajlovi.");
      setFile(null);
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setErr("Fajl je veći od 10 MiB.");
      setFile(null);
      return;
    }
    setFile(f);
  }

  async function submit() {
    if (!file) {
      setErr("Izaberite fajl.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("assignmentId", String(assignment.id));
      fd.append("file", file);
      await apiUpload("/api/submissions", fd);
      onSubmitted();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Predaj rad — ${assignment.title}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button loading={busy} onClick={submit} disabled={!file}>
            Predaj
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-ink-muted">{assignment.course.name} · Rok: {formatDeadlineBelgrade(assignment.deadline)}</p>
        <div
          className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center ${drag ? "border-brand bg-brand-50" : "border-line"}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files?.[0] ?? null);
          }}
        >
          <p className="text-sm text-ink-muted">Prevucite fajl ovde ili</p>
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="mt-2 text-sm"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
        </div>
        {file && (
          <p className="text-sm text-ink">
            {file.name} · {(file.size / 1024).toFixed(1)} KB
          </p>
        )}
        {err && <Alert kind="error">{err}</Alert>}
      </div>
    </Modal>
  );
}

// ---------- Moji radovi ----------

function WorksTab({ works, loading, onChanged }: { works: SubmissionSummaryDTO[]; loading: boolean; onChanged: () => void }) {
  const [replaceFor, setReplaceFor] = useState<SubmissionSummaryDTO | null>(null);
  const [reportFor, setReportFor] = useState<SubmissionSummaryDTO | null>(null);

  return (
    <div>
      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : works.length === 0 ? (
        <div className="card p-6 text-ink-muted">Još nemaš predatih radova.</div>
      ) : (
        <div className="space-y-4">
          {works.map((w) => {
            const rep = w.plagiarismReport;
            const canReplace = w.grade === null && rep?.status !== "PENDING";
            return (
              <div key={w.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-brand">{w.assignment.course.name}</p>
                    <h3 className="font-semibold text-ink">{w.assignment.title}</h3>
                    <p className="text-sm text-ink-muted">
                      {w.fileName} · {(w.fileSize / 1024).toFixed(1)} KB · {formatDeadlineBelgrade(w.submittedAt)}
                    </p>
                  </div>
                  <SubmissionStatusBadge status={w.grade === null ? "SUBMITTED" : "GRADED"} />
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  <span className="text-ink-muted">Sličnost:</span>
                  {rep ? <ScanStatusBadge status={rep.status} /> : <span className="text-ink-muted">Nije pokrenuto</span>}
                  {rep?.status === "COMPLETED" && (
                    <span className="font-medium">{rep.similarity === null ? "nije dostupno" : `${rep.similarity}%`}</span>
                  )}
                  <span className="text-ink-muted">Ocena:</span>
                  <span className="font-medium">{w.grade === null ? "Još nije ocenjen" : w.grade}</span>
                </div>

                {w.feedback && (
                  <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-ink">
                    <span className="font-medium">Komentar: </span>
                    {w.feedback}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={`/files/submissions/${w.id}`} className="btn-secondary">
                    Preuzmi dokument
                  </a>
                  {canReplace && (
                    <Button variant="secondary" onClick={() => setReplaceFor(w)}>
                      Zameni dokument
                    </Button>
                  )}
                  {rep?.status === "COMPLETED" && (
                    <Button variant="secondary" onClick={() => setReportFor(w)}>
                      Izveštaj
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {replaceFor && (
        <ReplaceModal
          submission={replaceFor}
          onClose={() => setReplaceFor(null)}
          onReplaced={onChanged}
        />
      )}
      {reportFor && <ReportModal submission={reportFor} onClose={() => setReportFor(null)} />}
    </div>
  );
}

function ReplaceModal({
  submission,
  onClose,
  onReplaced,
}: {
  submission: SubmissionSummaryDTO;
  onClose: () => void;
  onReplaced: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  function pick(f: File | null) {
    setErr("");
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "docx") {
      setErr("Dozvoljeni su samo PDF i DOCX fajlovi.");
      setFile(null);
      return;
    }
    setFile(f);
  }

  async function submit() {
    if (!file) {
      setErr("Izaberite fajl.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      await apiPatchForm(`/api/submissions/${submission.id}`, fd);
      onReplaced();
      onClose();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Zameni dokument"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button loading={busy} onClick={submit} disabled={!file}>
            Zameni
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <input
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
        {file && <p className="text-sm text-ink">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>}
        {err && <Alert kind="error">{err}</Alert>}
      </div>
    </Modal>
  );
}

function ReportModal({ submission, onClose }: { submission: SubmissionSummaryDTO; onClose: () => void }) {
  const [report, setReport] = useState<ReportDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiGet<ReportDTO | null>(`/api/submissions/${submission.id}/plagiarism`)
      .then(setReport)
      .catch((e) => setErr(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [submission.id]);

  return (
    <Modal
      title="Izveštaj o proveri sličnosti"
      onClose={onClose}
      footer={
        report?.status === "COMPLETED" ? (
          <Button variant="primary" onClick={() => report && generateReportPdf(report)}>
            Preuzmi PDF izveštaj
          </Button>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Zatvori
          </Button>
        )
      }
    >
      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : err ? (
        <Alert kind="error">{err}</Alert>
      ) : !report ? (
        <p className="text-ink-muted">Provera nije pokrenuta.</p>
      ) : (
        <div className="space-y-3">
          {report.mock && (
            <Alert kind="info">DEMO — simulirani rezultat</Alert>
          )}
          <div className="flex items-center gap-2">
            <ScanStatusBadge status={report.status} />
            {report.status === "COMPLETED" && (
              <span className="font-medium">
                Sličnost: {report.similarity === null ? "nije dostupno" : `${report.similarity}%`}
              </span>
            )}
          </div>
          {report.status === "FAILED" && <p className="text-sm text-danger">{report.errorMessage ?? "Provera nije uspela."}</p>}
          {report.status === "COMPLETED" && report.sources.length > 0 && (
            <div>
              <h4 className="mb-1 text-sm font-medium text-ink">Podudarni izvori</h4>
              <ul className="space-y-1 text-sm">
                {report.sources.map((s, i) => (
                  <li key={i} className="text-ink-muted">
                    {s.title}
                    {s.similarity !== undefined ? ` (${s.similarity}%)` : ""}
                    {s.url && (
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="ml-1 text-brand">
                        {s.url}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

// ---------- Moji predmeti ----------

function MyCoursesTab({ courses, loading }: { courses: CourseDTO[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }
  if (courses.length === 0) {
    return <div className="card p-6 text-ink-muted">Još nisi upisan ni na jedan predmet.</div>;
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => (
        <div key={c.id} className="card p-4">
          <h3 className="font-semibold text-ink">{c.name}</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Nastavnik: {c.teacher.firstName} {c.teacher.lastName}
          </p>
          <p className="text-sm text-ink-muted">Zadataka: {c.assignmentCount}</p>
        </div>
      ))}
    </div>
  );
}
