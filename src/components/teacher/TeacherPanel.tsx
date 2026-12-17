"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AssignmentDTO, CourseDTO, RosterSubmissionDTO, UserDTO } from "@/types";
import { apiGet, apiPost, apiPatch, apiDelete, errorMessage } from "@/lib/api-client";
import { useMe } from "@/lib/use-me";
import { formatDeadlineBelgrade } from "@/lib/time";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { SubmissionStatusBadge } from "@/components/ui/StatusBadge";

type Tab = "courses" | "assignments" | "works";

export function TeacherPanel() {
  const router = useRouter();
  const { user, loading: meLoading } = useMe();

  const [tab, setTab] = useState<Tab>("courses");
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [assignments, setAssignments] = useState<AssignmentDTO[]>([]);
  const [submissions, setSubmissions] = useState<{ total: number; ungraded: number }>({ total: 0, ungraded: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Za tab Radovi: selektovani predmet i zadatak (može se postaviti iz taba Zadaci).
  const [workCourse, setWorkCourse] = useState("");
  const [workAssignment, setWorkAssignment] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, a, s] = await Promise.all([
        apiGet<CourseDTO[]>("/api/courses"),
        apiGet<AssignmentDTO[]>("/api/assignments"),
        apiGet<UserDTO[] | RosterSubmissionDTO[]>("/api/submissions").catch(() => []),
      ]);
      setCourses(c);
      setAssignments(a);
      // /api/submissions za nastavnika vraća listu radova sa poljem grade.
      const subs = s as Array<{ grade: number | null }>;
      setSubmissions({ total: subs.length, ungraded: subs.filter((x) => x.grade === null).length });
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
    if (user.role !== "TEACHER") {
      router.replace("/" + user.role.toLowerCase());
      return;
    }
    load();
  }, [meLoading, user, router, load]);

  function openWorks(courseId: number, assignmentId: number) {
    setWorkCourse(String(courseId));
    setWorkAssignment(String(assignmentId));
    setTab("works");
  }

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
        <h1 className="page-title">Nastavnički panel</h1>
        <p className="page-subtitle">
          {user?.firstName} {user?.lastName}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Moji predmeti" value={courses.length} />
          <StatCard label="Ukupno predatih radova" value={submissions.total} />
          <StatCard label="Neocenjeni radovi" value={submissions.ungraded} />
        </div>

        {error && (
          <div className="mt-4">
            <Alert kind="error">{error}</Alert>
          </div>
        )}

        <div className="tabs mt-6">
          <button className={`tab ${tab === "courses" ? "tab-active" : ""}`} onClick={() => setTab("courses")}>
            Predmeti
          </button>
          <button className={`tab ${tab === "assignments" ? "tab-active" : ""}`} onClick={() => setTab("assignments")}>
            Zadaci
          </button>
          <button className={`tab ${tab === "works" ? "tab-active" : ""}`} onClick={() => setTab("works")}>
            Radovi
          </button>
        </div>

        {tab === "courses" && <CoursesTab courses={courses} loading={loading} />}
        {tab === "assignments" && (
          <AssignmentsTab
            courses={courses}
            assignments={assignments}
            loading={loading}
            onChanged={load}
            onOpenWorks={openWorks}
          />
        )}
        {tab === "works" && (
          <WorksTab
            courses={courses}
            assignments={assignments}
            course={workCourse}
            assignment={workAssignment}
            onCourse={setWorkCourse}
            onAssignment={setWorkAssignment}
          />
        )}
      </main>
    </div>
  );
}

// ---------- Predmeti ----------

function CoursesTab({ courses, loading }: { courses: CourseDTO[]; loading: boolean }) {
  const [selected, setSelected] = useState<CourseDTO | null>(null);

  return (
    <div>
      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : courses.length === 0 ? (
        <div className="card p-6 text-ink-muted">Administrator ti još nije dodelio predmet.</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <div key={c.id} className="card p-4">
              <h3 className="font-semibold text-ink">{c.name}</h3>
              <p className="mt-1 text-sm text-ink-muted">Studenata: {c.enrolledCount}</p>
              <p className="text-sm text-ink-muted">Zadataka: {c.assignmentCount}</p>
              <div className="mt-3">
                <Button variant="secondary" onClick={() => setSelected(c)}>
                  Studenti
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && <StudentsModal course={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function StudentsModal({ course, onClose }: { course: CourseDTO; onClose: () => void }) {
  const [students, setStudents] = useState<{ id: number; firstName: string; lastName: string; email: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiGet<{ id: number; firstName: string; lastName: string; email: string }[]>(`/api/courses/${course.id}/enrollments`)
      .then(setStudents)
      .catch((e) => setErr(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [course.id]);

  return (
    <Modal title={`Studenti — ${course.name}`} onClose={onClose}>
      <div className="space-y-3">
        {err && <Alert kind="error">{err}</Alert>}
        {loading ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : students.length === 0 ? (
          <p className="text-ink-muted">Nema upisanih studenata.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {students.map((s) => (
              <li key={s.id} className="px-3 py-2 text-sm">
                {s.firstName} {s.lastName} <span className="text-ink-muted">({s.email})</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

// ---------- Zadaci ----------

function AssignmentsTab(props: {
  courses: CourseDTO[];
  assignments: AssignmentDTO[];
  loading: boolean;
  onChanged: () => void;
  onOpenWorks: (courseId: number, assignmentId: number) => void;
}) {
  const [courseFilter, setCourseFilter] = useState("");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"create" | { edit: AssignmentDTO } | { del: AssignmentDTO } | null>(null);

  const filtered = useMemo(() => {
    return props.assignments.filter((a) => {
      if (courseFilter && String(a.courseId) !== courseFilter) return false;
      if (search && !a.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [props.assignments, courseFilter, search]);

  const columns: Column<AssignmentDTO>[] = [
    { key: "course", header: "Predmet", render: (r) => r.course.name },
    { key: "title", header: "Naziv" },
    { key: "deadline", header: "Rok", render: (r) => formatDeadlineBelgrade(r.deadline) },
    {
      key: "submitted",
      header: "Predato",
      render: (r) => `${r.submittedCount ?? 0}/${r.enrolledCount ?? 0}`,
    },
    {
      key: "actions",
      header: "Akcije",
      render: (r) => (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => props.onOpenWorks(r.courseId, r.id)}>
            Pregled radova
          </Button>
          <Button variant="secondary" onClick={() => setModal({ edit: r })}>
            Izmeni
          </Button>
          <Button variant="danger" onClick={() => setModal({ del: r })}>
            Obriši
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Select
          label="Predmet"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          placeholder="Svi moji predmeti"
          options={props.courses.map((c) => ({ value: c.id, label: c.name }))}
        />
        <Input label="Pretraga naziva" placeholder="Naziv zadatka" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button variant="primary" onClick={() => setModal("create")}>
          Novi zadatak
        </Button>
      </div>

      <div className="card">
        <DataTable columns={columns} rows={filtered} loading={props.loading} emptyMessage="Nema zadataka." />
      </div>

      {modal === "create" && (
        <AssignmentFormModal
          courses={props.courses}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            props.onChanged();
          }}
        />
      )}
      {modal && typeof modal === "object" && "edit" in modal && (
        <AssignmentFormModal
          courses={props.courses}
          editing={modal.edit}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            props.onChanged();
          }}
        />
      )}
      {modal && typeof modal === "object" && "del" in modal && (
        <ConfirmModal
          title="Obriši zadatak"
          message={`Da li ste sigurni da želite da obrišete zadatak „${modal.del.title}“?`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            await apiDelete(`/api/assignments/${modal.del.id}`);
            setModal(null);
            props.onChanged();
          }}
        />
      )}
    </div>
  );
}

function AssignmentFormModal({
  courses,
  editing,
  onClose,
  onSaved,
}: {
  courses: CourseDTO[];
  editing?: AssignmentDTO;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [courseId, setCourseId] = useState(String(editing?.courseId ?? ""));
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [deadline, setDeadline] = useState(editing ? toLocalInput(editing.deadline) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setBusy(true);
    setErr("");
    try {
      const body = {
        ...(editing ? {} : { courseId: Number(courseId) }),
        title,
        description,
        deadline: new Date(deadline).toISOString(),
      };
      if (editing) await apiPatch(`/api/assignments/${editing.id}`, body);
      else await apiPost("/api/assignments", body);
      onSaved();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={editing ? "Izmeni zadatak" : "Novi zadatak"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button loading={busy} onClick={submit}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert kind="error">{err}</Alert>}
        {!editing && (
          <Select
            label="Predmet"
            name="courseId"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            placeholder="Izaberite predmet"
            options={courses.map((c) => ({ value: c.id, label: c.name }))}
          />
        )}
        <Input label="Naziv zadatka" name="title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div>
          <label className="label" htmlFor="desc">
            Opis
          </label>
          <textarea
            id="desc"
            className="input min-h-24"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Input label="Rok (datum i vreme)" name="deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </div>
    </Modal>
  );
}

// ---------- Radovi ----------

function WorksTab({
  courses,
  assignments,
  course,
  assignment,
  onCourse,
  onAssignment,
}: {
  courses: CourseDTO[];
  assignments: AssignmentDTO[];
  course: string;
  assignment: string;
  onCourse: (v: string) => void;
  onAssignment: (v: string) => void;
}) {
  const router = useRouter();
  const [roster, setRoster] = useState<RosterSubmissionDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const courseAssignments = useMemo(
    () => (course ? assignments.filter((a) => String(a.courseId) === course) : []),
    [assignments, course],
  );

  useEffect(() => {
    if (!assignment) {
      setRoster([]);
      return;
    }
    setLoading(true);
    setErr("");
    apiGet<RosterSubmissionDTO[]>(`/api/assignments/${assignment}/submissions`)
      .then(setRoster)
      .catch((e) => setErr(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [assignment]);

  const filtered = useMemo(() => {
    return roster.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!`${r.student.firstName} ${r.student.lastName}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [roster, statusFilter, search]);

  const submitted = roster.filter((r) => r.submission !== null).length;
  const ungraded = roster.filter((r) => r.submission && r.submission.grade === null).length;

  const columns: Column<RosterSubmissionDTO>[] = [
    {
      key: "student",
      header: "Student",
      render: (r) => `${r.student.firstName} ${r.student.lastName}`,
    },
    {
      key: "submittedAt",
      header: "Datum predaje",
      render: (r) => (r.submission ? formatDeadlineBelgrade(r.submission.submittedAt) : "—"),
    },
    { key: "status", header: "Status", render: (r) => <SubmissionStatusBadge status={r.status} /> },
    {
      key: "similarity",
      header: "Sličnost / Provera",
      render: (r) => {
        if (!r.submission) return "—";
        const rep = r.submission.plagiarismReport;
        if (!rep) return "Nije pokrenuto";
        if (rep.status === "COMPLETED") return rep.similarity === null ? "nije dostupno" : `${rep.similarity}%`;
        if (rep.status === "PENDING") return "Provera u toku";
        return "Provera nije uspela";
      },
    },
    {
      key: "grade",
      header: "Ocena",
      render: (r) => (r.submission?.grade != null ? r.submission.grade : "—"),
    },
    {
      key: "actions",
      header: "Akcija",
      render: (r) =>
        r.submission ? (
          <Button variant="secondary" onClick={() => router.push(`/teacher/submissions/${r.submission!.id}`)}>
            Pregled rada
          </Button>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Select
          label="Predmet"
          value={course}
          onChange={(e) => {
            onCourse(e.target.value);
            onAssignment("");
          }}
          placeholder="Izaberite predmet"
          options={courses.map((c) => ({ value: c.id, label: c.name }))}
        />
        <Select
          label="Zadatak"
          value={assignment}
          onChange={(e) => onAssignment(e.target.value)}
          placeholder="Izaberite zadatak"
          options={courseAssignments.map((a) => ({ value: a.id, label: a.title }))}
        />
        <Input label="Pretraga studenta" placeholder="Ime" value={search} onChange={(e) => setSearch(e.target.value)} />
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
      </div>

      {err && (
        <div className="mb-4">
          <Alert kind="error">{err}</Alert>
        </div>
      )}

      {assignment ? (
        <>
          <div className="mb-4 flex gap-6 text-sm text-ink-muted">
            <span>Predato: {submitted}/{roster.length}</span>
            <span>Neocenjeno: {ungraded}</span>
          </div>
          <div className="card">
            <DataTable columns={columns} rows={filtered} loading={loading} emptyMessage="Nema upisanih studenata." />
          </div>
        </>
      ) : (
        <div className="card p-6 text-ink-muted">Izaberite predmet i zadatak da biste videli radove.</div>
      )}
    </div>
  );
}

// Pomoćne funkcije

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ConfirmModal({
  title,
  message,
  onClose,
  onConfirm,
}: {
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              setErr("");
              try {
                await onConfirm();
              } catch (e) {
                setErr(errorMessage(e));
                setBusy(false);
              }
            }}
          >
            Potvrdi
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert kind="error">{err}</Alert>}
        <p className="text-ink">{message}</p>
      </div>
    </Modal>
  );
}
