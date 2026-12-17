import { prisma } from "@/lib/prisma";
import { gradeSchema, parseOrThrow, parsePositiveIntParam } from "@/lib/validation";
import { Errors } from "@/lib/errors";
import {
  getSubmissionContext,
  requireEnrollment,
  requireSubmissionAccess,
  requireSubmissionAuthor,
  requireSubmissionTeacher,
} from "@/lib/permissions";
import { toSubmissionDTO } from "./dto";
import { validateAndReadFile, saveFile, deleteFileByKey, isFileLike } from "./storage";
import type { SessionUser } from "@/lib/auth";

async function freshSubmissionDto(id: number) {
  const ctx = await getSubmissionContext(id);
  if (!ctx) throw Errors.notFound("Rad nije pronađen.");
  return toSubmissionDTO(ctx);
}

export async function createSubmission(user: SessionUser, formData: FormData) {
  if (user.role !== "STUDENT") throw Errors.forbidden("Samo student može predati rad.");

  const assignmentIdRaw = formData.get("assignmentId");
  if (typeof assignmentIdRaw !== "string") {
    throw Errors.validation("Nedostaje zadatak.", { assignmentId: "Zadatak je obavezan." });
  }
  const assignmentId = parsePositiveIntParam(assignmentIdRaw);
  const file = formData.get("file");
  if (!isFileLike(file)) {
    throw Errors.validation("Nedostaje fajl.", { file: "Fajl je obavezan." });
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { course: true },
  });
  if (!assignment) throw Errors.notFound("Zadatak nije pronađen.");

  await requireEnrollment(assignment.courseId, user.id);

  if (Date.now() >= assignment.deadline.getTime()) {
    throw Errors.conflict("Rok za predaju je istekao.");
  }

  const existing = await prisma.submission.findUnique({
    where: { studentId_assignmentId: { studentId: user.id, assignmentId } },
  });
  if (existing) throw Errors.conflict("Već ste predali rad za ovaj zadatak.");

  const stored = await validateAndReadFile(file);
  const storageKey = saveFile(stored.buffer, stored.mimeType);

  try {
    const created = await prisma.submission.create({
      data: {
        studentId: user.id,
        assignmentId,
        storageKey,
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        fileSize: stored.size,
      },
    });
    return freshSubmissionDto(created.id);
  } catch (e) {
    // Ako upis u bazu ne uspe, ukloni novi fajl da ne ostane siroče.
    deleteFileByKey(storageKey);
    throw e;
  }
}

export async function replaceSubmission(user: SessionUser, id: number, formData: FormData) {
  const submission = await requireSubmissionAuthor(id, user);

  const file = formData.get("file");
  if (!isFileLike(file)) {
    throw Errors.validation("Nedostaje fajl.", { file: "Fajl je obavezan." });
  }

  if (Date.now() >= submission.assignment.deadline.getTime()) {
    throw Errors.conflict("Rok za predaju je istekao.");
  }
  if (submission.grade !== null) {
    throw Errors.conflict("Ocenjeni rad se ne može zameniti.");
  }
  if (submission.report && submission.report.status === "PENDING") {
    throw Errors.conflict("Provera je u toku; zamena trenutno nije moguća.");
  }

  const stored = await validateAndReadFile(file);
  const newKey = saveFile(stored.buffer, stored.mimeType);
  const oldKey = submission.storageKey;

  try {
    // Uslovni update sprečava trku između zamene i ocenjivanja/provere.
    const result = await prisma.submission.updateMany({
      where: { id, grade: null, storageKey: oldKey },
      data: {
        storageKey: newKey,
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        fileSize: stored.size,
        submittedAt: new Date(),
      },
    });
    if (result.count === 0) {
      throw Errors.conflict("Rad je u međuvremenu promenjen; osvežite stranicu.");
    }

    // Briši stari aktuelni izveštaj (novi fajl → novi izveštaj).
    await prisma.plagiarismReport.deleteMany({ where: { submissionId: id } });

    // Tek nakon uspešnog commit-a ukloni stari fajl.
    deleteFileByKey(oldKey);
    return freshSubmissionDto(id);
  } catch (e) {
    deleteFileByKey(newKey);
    throw e;
  }
}

export async function gradeSubmission(user: SessionUser, id: number, input: unknown) {
  const submission = await requireSubmissionTeacher(id, user);
  const data = parseOrThrow(gradeSchema, input);

  const update: { grade: number; gradedAt: Date; gradedById: number; feedback?: string | null } = {
    grade: data.grade,
    gradedAt: new Date(),
    gradedById: user.id,
  };
  if (data.feedback !== undefined) {
    update.feedback = data.feedback; // null čisti, undefined zadržava prethodni
  }

  await prisma.submission.update({ where: { id }, data: update });
  return freshSubmissionDto(id);
}

export async function getSubmission(user: SessionUser, id: number) {
  await requireSubmissionAccess(id, user);
  return freshSubmissionDto(id);
}

export async function listSubmissions(
  user: SessionUser,
  query: { courseId?: string; assignmentId?: string },
) {
  const courseId = query.courseId ? parsePositiveIntParam(query.courseId) : undefined;
  const assignmentId = query.assignmentId ? parsePositiveIntParam(query.assignmentId) : undefined;

  let where: Record<string, unknown> = {};
  if (user.role === "TEACHER") {
    where = { assignment: { course: { teacherId: user.id } } };
  } else if (user.role === "STUDENT") {
    where = { studentId: user.id };
  } else {
    throw Errors.forbidden("Administrator nema pristup predajama.");
  }
  if (courseId) where = { ...where, assignment: { ...(where.assignment as object), courseId } };
  if (assignmentId) where = { ...where, assignmentId };

  const submissions = await prisma.submission.findMany({
    where,
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      assignment: { include: { course: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } } } },
      gradedBy: { select: { id: true, firstName: true, lastName: true } },
      report: true,
    },
    orderBy: { submittedAt: "desc" },
  });

  return submissions.map(toSubmissionDTO);
}
