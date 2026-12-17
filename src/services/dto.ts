import type {
  AssignmentDTO,
  CourseDTO,
  PlagiarismSummaryDTO,
  ReportDTO,
  ReportSourceDTO,
  RosterSubmissionDTO,
  SubmissionSummaryDTO,
  UserDTO,
} from "@/types";
import type { Role } from "@prisma/client";
import { toIso } from "@/lib/time";

export interface UserLike {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
}

export function toUserDTO(u: UserLike): UserDTO {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: toIso(u.createdAt),
  };
}

interface CourseWithMeta {
  id: number;
  name: string;
  teacherId: number;
  createdAt: Date;
  teacher: { id: number; firstName: string; lastName: string };
  enrolledCount?: number;
  assignmentCount?: number;
  _count?: { enrollments?: number; assignments?: number };
}

export function toCourseDTO(c: CourseWithMeta): CourseDTO {
  const enrolledCount =
    c.enrolledCount ?? c._count?.enrollments ?? 0;
  const assignmentCount =
    c.assignmentCount ?? c._count?.assignments ?? 0;
  return {
    id: c.id,
    name: c.name,
    teacherId: c.teacherId,
    teacher: { id: c.teacher.id, firstName: c.teacher.firstName, lastName: c.teacher.lastName },
    enrolledCount,
    assignmentCount,
    createdAt: toIso(c.createdAt),
  };
}

export function toPlagiarismSummary(report: {
  status: "PENDING" | "COMPLETED" | "FAILED";
  similarity: unknown;
  checkedAt: Date | null;
  provider: string;
} | null): PlagiarismSummaryDTO | null {
  if (!report) return null;
  return {
    status: report.status,
    similarity: report.similarity === null || report.similarity === undefined
      ? null
      : Number(report.similarity),
    checkedAt: report.checkedAt ? toIso(report.checkedAt) : null,
    provider: report.provider,
  };
}

interface SubmissionForDto {
  id: number;
  assignmentId: number;
  studentId: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  submittedAt: Date;
  grade: number | null;
  feedback: string | null;
  gradedAt: Date | null;
  student: { id: number; firstName: string; lastName: string; email?: string };
  assignment: {
    id: number;
    title: string;
    deadline: Date;
    course: { id: number; name: string };
  };
  gradedBy: { id: number; firstName: string; lastName: string } | null;
  report: {
    status: "PENDING" | "COMPLETED" | "FAILED";
    similarity: unknown;
    checkedAt: Date | null;
    provider: string;
  } | null;
}

export function toSubmissionDTO(s: SubmissionForDto): SubmissionSummaryDTO {
  return {
    id: s.id,
    assignmentId: s.assignmentId,
    studentId: s.studentId,
    assignment: {
      id: s.assignment.id,
      title: s.assignment.title,
      deadline: toIso(s.assignment.deadline),
      course: { id: s.assignment.course.id, name: s.assignment.course.name },
    },
    student: {
      id: s.student.id,
      firstName: s.student.firstName,
      lastName: s.student.lastName,
      ...(s.student.email ? { email: s.student.email } : {}),
    },
    fileName: s.fileName,
    mimeType: s.mimeType,
    fileSize: s.fileSize,
    submittedAt: toIso(s.submittedAt),
    grade: s.grade,
    feedback: s.feedback,
    gradedAt: s.gradedAt ? toIso(s.gradedAt) : null,
    gradedBy: s.gradedBy
      ? { id: s.gradedBy.id, firstName: s.gradedBy.firstName, lastName: s.gradedBy.lastName }
      : null,
    plagiarismReport: toPlagiarismSummary(s.report),
  };
}

export function toAssignmentDTO(a: {
  id: number;
  courseId: number;
  title: string;
  description: string;
  deadline: Date;
  createdAt: Date;
  course: {
    id: number;
    name: string;
    teacher: { id: number; firstName: string; lastName: string };
  };
  submittedCount?: number;
  enrolledCount?: number;
  mySubmission?: SubmissionForDto | null;
  derivedStatus?: string;
}): AssignmentDTO {
  return {
    id: a.id,
    courseId: a.courseId,
    course: {
      id: a.course.id,
      name: a.course.name,
      teacher: {
        id: a.course.teacher.id,
        firstName: a.course.teacher.firstName,
        lastName: a.course.teacher.lastName,
      },
    },
    title: a.title,
    description: a.description,
    deadline: toIso(a.deadline),
    createdAt: toIso(a.createdAt),
    submittedCount: a.submittedCount,
    enrolledCount: a.enrolledCount,
    mySubmission: a.mySubmission ? toSubmissionDTO(a.mySubmission) : null,
    derivedStatus: a.derivedStatus as AssignmentDTO["derivedStatus"],
  };
}

export function toReportDTO(r: {
  id: number;
  submissionId: number;
  status: "PENDING" | "COMPLETED" | "FAILED";
  provider: string;
  externalScanId?: string | null;
  similarity: unknown;
  sources: unknown;
  errorMessage: string | null;
  checkedAt: Date | null;
  storageKey?: string;
  submission: {
    id: number;
    fileName: string;
    mimeType: string;
    submittedAt: Date;
    student: { id: number; firstName: string; lastName: string };
    assignment: {
      id: number;
      title: string;
      course: { id: number; name: string; teacher: { id: number; firstName: string; lastName: string } };
    };
  };
}, mock: boolean): ReportDTO {
  const sources = (Array.isArray(r.sources) ? r.sources : []) as ReportSourceDTO[];
  return {
    id: r.id,
    submissionId: r.submissionId,
    status: r.status,
    provider: r.provider,
    similarity: r.similarity === null || r.similarity === undefined ? null : Number(r.similarity),
    sources,
    checkedAt: r.checkedAt ? toIso(r.checkedAt) : null,
    errorMessage: r.errorMessage,
    mock,
    assignment: {
      id: r.submission.assignment.id,
      title: r.submission.assignment.title,
      course: {
        id: r.submission.assignment.course.id,
        name: r.submission.assignment.course.name,
      },
    },
    student: {
      id: r.submission.student.id,
      firstName: r.submission.student.firstName,
      lastName: r.submission.student.lastName,
    },
    teacher: {
      id: r.submission.assignment.course.teacher.id,
      firstName: r.submission.assignment.course.teacher.firstName,
      lastName: r.submission.assignment.course.teacher.lastName,
    },
    document: {
      fileName: r.submission.fileName,
      mimeType: r.submission.mimeType,
      submittedAt: toIso(r.submission.submittedAt),
    },
  };
}

export function toRosterSubmissionDTO(r: {
  student: { id: number; firstName: string; lastName: string; email: string };
  submission: SubmissionForDto | null;
  status: string;
}): RosterSubmissionDTO {
  return {
    student: { id: r.student.id, firstName: r.student.firstName, lastName: r.student.lastName, email: r.student.email },
    submission: r.submission ? toSubmissionDTO(r.submission) : null,
    status: r.status as RosterSubmissionDTO["status"],
  };
}
