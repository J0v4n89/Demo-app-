"use client";

import type { DerivedSubmissionStatus, ScanStatus } from "@/types";

const submissionLabels: Record<DerivedSubmissionStatus, string> = {
  WAITING: "Čeka predaju",
  MISSED: "Nije predato u roku",
  SUBMITTED: "Predato",
  GRADED: "Ocenjeno",
};

const submissionStyles: Record<DerivedSubmissionStatus, string> = {
  WAITING: "bg-blue-50 text-brand border-blue-200",
  MISSED: "bg-red-50 text-danger border-red-200",
  SUBMITTED: "bg-amber-50 text-warning border-amber-200",
  GRADED: "bg-green-50 text-success border-green-200",
};

const scanLabels: Record<ScanStatus, string> = {
  PENDING: "Provera u toku",
  COMPLETED: "Završeno",
  FAILED: "Provera nije uspela",
};

const scanStyles: Record<ScanStatus, string> = {
  PENDING: "bg-amber-50 text-warning border-amber-200",
  COMPLETED: "bg-green-50 text-success border-green-200",
  FAILED: "bg-red-50 text-danger border-red-200",
};

function Badge({ label, cls }: { label: string; cls: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

export function SubmissionStatusBadge({ status }: { status: DerivedSubmissionStatus }) {
  return <Badge label={submissionLabels[status]} cls={submissionStyles[status]} />;
}

export function ScanStatusBadge({ status }: { status: ScanStatus }) {
  return <Badge label={scanLabels[status]} cls={scanStyles[status]} />;
}
