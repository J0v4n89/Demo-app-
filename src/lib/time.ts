import type { DerivedSubmissionStatus } from "@/types";

export function toIso(date: Date): string {
  return date.toISOString();
}

export function nowIso(): string {
  return new Date().toISOString();
}

// Izvodi status predaje iz stvarnih podataka (nije posebna kolona u bazi).
export function deriveSubmissionStatus(
  hasSubmission: boolean,
  graded: boolean,
  deadline: Date,
  serverNow: Date,
): DerivedSubmissionStatus {
  if (!hasSubmission) {
    return serverNow.getTime() < deadline.getTime() ? "WAITING" : "MISSED";
  }
  return graded ? "GRADED" : "SUBMITTED";
}

// Formatira rok u vremenskoj zoni Europe/Belgrade (datum + sat:minut).
export function formatDeadlineBelgrade(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("sr-Latn-RS", {
    timeZone: "Europe/Belgrade",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

// Proverava da li je ISO string validan i parsira ga u Date.
export function parseDateOrNull(iso: string): Date | null {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}
