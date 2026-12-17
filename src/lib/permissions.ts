import { prisma } from "./prisma";
import { getCurrentUser, type SessionUser } from "./auth";
import { Errors } from "./errors";
import type { Course, Enrollment, Role } from "@prisma/client";

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw Errors.unauthenticated();
  return user;
}

export function requireRole(user: SessionUser, roles: Role[]) {
  if (!roles.includes(user.role)) throw Errors.forbidden();
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  return requireRole(user, ["ADMIN"]);
}

export async function getCourseOrThrow(courseId: number): Promise<Course> {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw Errors.notFound("Predmet nije pronađen.");
  return course;
}

// Nastavnik mora biti odgovorni nastavnik predmeta (Course.teacherId je izvor istine).
export async function requireCourseTeacher(courseId: number, userId: number): Promise<Course> {
  const course = await getCourseOrThrow(courseId);
  if (course.teacherId !== userId) throw Errors.forbidden("Nemate pristup ovom predmetu.");
  return course;
}

export async function requireEnrollment(courseId: number, studentId: number): Promise<Enrollment> {
  const e = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
  });
  if (!e) throw Errors.forbidden("Niste upisani na ovaj predmet.");
  return e;
}

export type SubmissionContext = NonNullable<Awaited<ReturnType<typeof getSubmissionContext>>>;

export async function getSubmissionContext(id: number) {
  const submission = await prisma.submission.findUnique({
    where: { id },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      assignment: {
        include: {
          course: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
        },
      },
      gradedBy: { select: { id: true, firstName: true, lastName: true } },
      report: true,
    },
  });
  return submission;
}

export function isSubmissionAuthor(submission: SubmissionContext, userId: number): boolean {
  return submission.studentId === userId;
}

export function isSubmissionTeacher(submission: SubmissionContext, userId: number): boolean {
  return submission.assignment.course.teacherId === userId;
}

// Za čitanje/detalje/download: autor ili odgovorni nastavnik. Nepostojeće ili van
// nadležnosti vraća 404 radi zaštite metapodataka.
export async function requireSubmissionAccess(id: number, user: SessionUser) {
  const submission = await getSubmissionContext(id);
  if (!submission) throw Errors.notFound("Rad nije pronađen.");
  if (user.role === "ADMIN") throw Errors.forbidden("Administrator nema pristup sadržaju predaja.");
  if (!isSubmissionAuthor(submission, user.id) && !isSubmissionTeacher(submission, user.id)) {
    throw Errors.notFound("Rad nije pronađen.");
  }
  return submission;
}

// Za mutacije nastavnika (ocena, provera): samo odgovorni nastavnik.
export async function requireSubmissionTeacher(id: number, user: SessionUser) {
  if (user.role !== "TEACHER") throw Errors.forbidden("Samo nastavnik može izvršiti ovu akciju.");
  const submission = await getSubmissionContext(id);
  if (!submission) throw Errors.notFound("Rad nije pronađen.");
  if (!isSubmissionTeacher(submission, user.id)) {
    throw Errors.forbidden("Nemate pristup ovom radu.");
  }
  return submission;
}

// Za mutacije studenta (zamena): samo autor.
export async function requireSubmissionAuthor(id: number, user: SessionUser) {
  if (user.role !== "STUDENT") throw Errors.forbidden("Samo student može izvršiti ovu akciju.");
  const submission = await getSubmissionContext(id);
  if (!submission) throw Errors.notFound("Rad nije pronađen.");
  if (!isSubmissionAuthor(submission, user.id)) {
    throw Errors.forbidden("Možete menjati samo sopstvenu predaju.");
  }
  return submission;
}
