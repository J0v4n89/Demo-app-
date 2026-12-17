"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { ReportDTO, SubmissionSummaryDTO } from "@/types";
import { apiGet, apiPost, apiPatch, errorMessage } from "@/lib/api-client";
import { useMe } from "@/lib/use-me";
import { formatDeadlineBelgrade } from "@/lib/time";
import { generateReportPdf } from "@/lib/report-pdf";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { SubmissionStatusBadge, ScanStatusBadge } from "@/components/ui/StatusBadge";

export function SubmissionDetail() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const { user, loading: meLoading } = useMe();
  const [sub, setSub] = useState<SubmissionSummaryDTO | null>(null);
  const [report, setReport] = useState<ReportDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [grade, setGrade] = useState("");
  const [feedback, setFeedback] = useState("");
  const [gradeBusy, setGradeBusy] = useState(false);
  const [gradeMsg, setGradeMsg] = useState("");
  const [scanBusy, setScanBusy] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadReport = useCallback(async () => {
    try {
      const r = await apiGet<ReportDTO | null>(`/api/submissions/${id}/plagiarism`);
      setReport(r);
      return r;
    } catch {
      return null;
    }
  }, [id]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const s = await apiGet<SubmissionSummaryDTO>(`/api/submissions/${id}`);
      setSub(s);
      if (s.grade != null) setGrade(String(s.grade));
      if (s.feedback) setFeedback(s.feedback);
      await loadReport();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id, loadReport]);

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
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [meLoading, user, router, load]);

  function stopPoll() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  function startPoll() {
    stopPoll();
    pollRef.current = setInterval(async () => {
      const r = await loadReport();
      if (r && r.status !== "PENDING") stopPoll();
    }, 15000);
  }

  async function runScan(force: boolean) {
    setScanBusy(true);
    setError("");
    try {
      const r = await apiPost<ReportDTO>(`/api/submissions/${id}/plagiarism`, { force });
      setReport(r);
      if (r.status === "PENDING") startPoll();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setScanBusy(false);
    }
  }

  async function refreshScan() {
    setScanBusy(true);
    setError("");
    try {
      const r = await apiPost<ReportDTO>(`/api/submissions/${id}/plagiarism/refresh`, {});
      setReport(r);
      if (r.status !== "PENDING") stopPoll();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setScanBusy(false);
    }
  }

  async function saveGrade() {
    setGradeBusy(true);
    setGradeMsg("");
    try {
      const g = Number(grade);
      const s = await apiPatch<SubmissionSummaryDTO>(`/api/submissions/${id}/grade`, {
        grade: g,
        feedback: feedback || null,
      });
      setSub(s);
      setGradeMsg("Ocena je sačuvana.");
    } catch (e) {
      setGradeMsg(errorMessage(e));
    } finally {
      setGradeBusy(false);
    }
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
        <button onClick={() => router.push("/teacher")} className="text-sm text-brand hover:underline">
          ← Nazad na radove
        </button>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : error && !sub ? (
          <div className="mt-6">
            <Alert kind="error">{error}</Alert>
          </div>
        ) : sub ? (
          <div className="mt-4 space-y-6">
            <div className="card p-5">
              <p className="text-sm font-medium text-brand">{sub.assignment.course.name}</p>
              <h1 className="page-title">{sub.assignment.title}</h1>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-muted">
                <span>Student: {sub.student.firstName} {sub.student.lastName}</span>
                <span>Rok: {formatDeadlineBelgrade(sub.assignment.deadline)}</span>
                <span>Predato: {formatDeadlineBelgrade(sub.submittedAt)}</span>
              </div>
              <div className="mt-2">
                <SubmissionStatusBadge status={sub.grade === null ? "SUBMITTED" : "GRADED"} />
              </div>
            </div>

            {error && <Alert kind="error">{error}</Alert>}

            <div className="card p-5">
              <h2 className="text-lg font-semibold text-ink">Dokument</h2>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink-muted">
                <span>{sub.fileName}</span>
                <span>{sub.mimeType === "application/pdf" ? "PDF" : "DOCX"}</span>
                <span>{(sub.fileSize / 1024).toFixed(1)} KB</span>
                <a href={`/files/submissions/${sub.id}`} className="btn-secondary">
                  Preuzmi dokument
                </a>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="text-lg font-semibold text-ink">Provera plagijarizma</h2>
              <div className="mt-3 space-y-3">
                {!report ? (
                  <div className="flex items-center gap-3">
                    <Button variant="primary" loading={scanBusy} onClick={() => runScan(false)}>
                      Pokreni proveru
                    </Button>
                  </div>
                ) : (
                  <>
                    {report.mock && <Alert kind="info">DEMO — simulirani rezultat</Alert>}
                    <div className="flex items-center gap-3">
                      <ScanStatusBadge status={report.status} />
                      {report.status === "COMPLETED" && (
                        <span className="font-medium">
                          Sličnost: {report.similarity === null ? "nije dostupno" : `${report.similarity}%`}
                        </span>
                      )}
                    </div>

                    {report.status === "PENDING" && (
                      <div className="flex items-center gap-3">
                        <Spinner />
                        <span className="text-sm text-ink-muted">Provera je u toku…</span>
                        <Button variant="secondary" loading={scanBusy} onClick={refreshScan}>
                          Osveži rezultat
                        </Button>
                      </div>
                    )}

                    {report.status === "FAILED" && (
                      <div className="flex items-center gap-3">
                        <p className="text-sm text-danger">{report.errorMessage ?? "Provera nije uspela."}</p>
                        <Button variant="secondary" loading={scanBusy} onClick={() => runScan(false)}>
                          Pokušaj ponovo
                        </Button>
                      </div>
                    )}

                    {report.status === "COMPLETED" && (
                      <>
                        {report.sources.length > 0 ? (
                          <ul className="space-y-1 text-sm text-ink-muted">
                            {report.sources.map((s, i) => (
                              <li key={i}>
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
                        ) : (
                          <p className="text-sm text-ink-muted">Provajder nije vratio detalje izvora.</p>
                        )}
                        <div className="flex gap-2">
                          <Button variant="primary" onClick={() => generateReportPdf(report)}>
                            Preuzmi PDF izveštaj
                          </Button>
                          <Button variant="secondary" onClick={() => runScan(true)}>
                            Ponovi proveru
                          </Button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="card p-5">
              <h2 className="text-lg font-semibold text-ink">Ocenjivanje</h2>
              <div className="mt-3 max-w-md space-y-3">
                <Select
                  label="Ocena (5–10)"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  placeholder="Izaberite ocenu"
                  options={[5, 6, 7, 8, 9, 10].map((g) => ({ value: g, label: String(g) }))}
                />
                <div>
                  <label className="label" htmlFor="fb">
                    Komentar (opciono)
                  </label>
                  <textarea
                    id="fb"
                    className="input min-h-20"
                    value={feedback}
                    maxLength={2000}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                </div>
                {gradeMsg && (
                  <Alert kind={gradeMsg === "Ocena je sačuvana." ? "success" : "error"}>{gradeMsg}</Alert>
                )}
                <Button variant="primary" loading={gradeBusy} onClick={saveGrade}>
                  Sačuvaj ocenu
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
