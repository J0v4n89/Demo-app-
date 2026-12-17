// Tipovi DTO-ova koji se šalju između API-ja i UI-ja (bez osetljivih polja).
// Usklađeno sa specifikacijom, poglavlje 8.1.

import type { Role, ScanStatus } from "@prisma/client";

export type { Role, ScanStatus } from "@prisma/client";

export interface UserDTO {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface TeacherRosterDTO {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
}

export interface CourseTeacherDTO {
  id: number;
  firstName: string;
  lastName: string;
}

export interface CourseDTO {
  id: number;
  name: string;
  teacherId?: number;
  teacher: CourseTeacherDTO;
  enrolledCount: number;
  assignmentCount: number;
  createdAt: string;
}

export interface PlagiarismSummaryDTO {
  status: ScanStatus;
  similarity: number | null;
  checkedAt: string | null;
  provider: string;
}

export interface SubmissionSummaryDTO {
  id: number;
  assignmentId: number;
  studentId: number;
  assignment: {
    id: number;
    title: string;
    deadline: string;
    course: { id: number; name: string };
  };
  student: {
    id: number;
    firstName: string;
    lastName: string;
    email?: string;
  };
  fileName: string;
  mimeType: string;
  fileSize: number;
  submittedAt: string;
  grade: number | null;
  feedback: string | null;
  gradedAt: string | null;
  gradedBy: { id: number; firstName: string; lastName: string } | null;
  plagiarismReport: PlagiarismSummaryDTO | null;
}

export interface AssignmentDTO {
  id: number;
  courseId: number;
  course: {
    id: number;
    name: string;
    teacher: { id: number; firstName: string; lastName: string };
  };
  title: string;
  description: string;
  deadline: string;
  createdAt: string;
  submittedCount?: number;
  enrolledCount?: number;
  mySubmission?: SubmissionSummaryDTO | null;
  derivedStatus?: DerivedSubmissionStatus;
}

export type DerivedSubmissionStatus =
  | "WAITING" // nema predaje, rok nije istekao
  | "MISSED" // nema predaje, rok istekao
  | "SUBMITTED" // predaja postoji, ocena null
  | "GRADED"; // predaja postoji, ocena != null

export interface RosterSubmissionDTO {
  student: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
  };
  submission: SubmissionSummaryDTO | null;
  status: DerivedSubmissionStatus;
}

export interface ReportSourceDTO {
  title: string;
  url?: string;
  similarity?: number;
}

export interface ReportDTO {
  id: number;
  submissionId: number;
  status: ScanStatus;
  provider: string;
  similarity: number | null;
  sources: ReportSourceDTO[];
  checkedAt: string | null;
  errorMessage: string | null;
  mock: boolean;
  // Kontekst za PDF izveštaj
  assignment: { id: number; title: string; course: { id: number; name: string } };
  student: { id: number; firstName: string; lastName: string };
  teacher: { id: number; firstName: string; lastName: string };
  document: { fileName: string; mimeType: string; submittedAt: string };
}

export interface ApiEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}
