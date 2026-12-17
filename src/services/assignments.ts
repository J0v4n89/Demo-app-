import { prisma } from "@/lib/prisma";
import {
  createAssignmentSchema,
  updateAssignmentSchema,
  parseOrThrow,
  parsePositiveIntParam,
} from "@/lib/validation";
import { Errors } from "@/lib/errors";
import { toAssignmentDTO, toRosterSubmissionDTO } from "./dto";
import { deriveSubmissionStatus, parseDateOrNull, toIso } from "@/lib/time";
import type { SessionUser } from "@/lib/auth";

function parseDeadlineOrThrow(iso: string): Date {
  const d = parseDateOrNull(iso);
  if (!d) throw Errors.validation("Rok nije ispravan datum.", { deadline: "Neispravan datum." });
  return d;
}

async function teacherCourseOrThrow(courseId: number, teacherId: number) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw Errors.notFound("Predmet nije pronađen.");
  if (course.teacherId !== teacherId) {
    throw Errors.forbidden("Zadatke možete kreirati samo na svojim predmetima.");
  }
  return course;
}

export async function listAssignments(
  user: SessionUser,
  query: { courseId?: string; q?: string; status?: string; sort?: string },
) {
  const serverNow = new Date();
  const courseId = query.courseId ? parsePositiveIntParam(query.courseId) : undefined;

  if (user.role === "TEACHER") {
    const where: Record<string, unknown> = { course: { teacherId: user.id } };
    if (courseId) where.courseId = courseId;
    if (query.q?.trim()) {
      where.title = { contains: query.q.trim() };
    }

    const assignments = await prisma.assignment.findMany({
      where,
      include: {
        course: {
          include: {
            teacher: { select: { id: true, firstName: true, lastName: true } },
            _count: { select: { enrollments: true } },
          },
        },
        _count: { select: { submissions: true } },
      },
      orderBy: { deadline: "asc" },
    });

    const data = assignments.map((a) =>
      toAssignmentDTO({
        ...a,
        submittedCount: a._count.submissions,
        enrolledCount: a.course._count.enrollments,
      }),
    );
    return { data, meta: { serverNow: toIso(serverNow) } };
  }

  // STUDENT: samo upisani predmeti + sopstvena predaja.
  const where: Record<string, unknown> = {
    course: { enrollments: { some: { studentId: user.id } } },
  };
  if (courseId) where.courseId = courseId;
  if (query.q?.trim()) {
    where.title = { contains: query.q.trim() };
  }

  const assignments = await prisma.assignment.findMany({
    where,
    include: {
      course: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
      submissions: {
        where: { studentId: user.id },
        include: {
          student: { select: { id: true, firstName: true, lastName: true } },
          assignment: { include: { course: { select: { id: true, name: true } } } },
          gradedBy: { select: { id: true, firstName: true, lastName: true } },
          report: true,
        },
      },
    },
    orderBy: { deadline: "asc" },
  });

  const data = assignments.map((a) => {
    const my = a.submissions[0] ?? null;
    const derivedStatus = deriveSubmissionStatus(
      my !== null,
      (my?.grade ?? null) !== null,
      a.deadline,
      serverNow,
    );
    return toAssignmentDTO({
      ...a,
      mySubmission: my,
      derivedStatus,
    });
  });

  // Sortiranje po najbližem roku je podrazumevano (orderBy iznad).
  return { data, meta: { serverNow: toIso(serverNow) } };
}

export async function createAssignment(user: SessionUser, input: unknown) {
  const data = parseOrThrow(createAssignmentSchema, input);
  const deadline = parseDeadlineOrThrow(data.deadline);

  await teacherCourseOrThrow(data.courseId, user.id);

  if (deadline.getTime() <= Date.now()) {
    throw Errors.validation("Rok mora biti u budućnosti.", {
      deadline: "Rok mora biti budući datum i vreme.",
    });
  }

  const assignment = await prisma.assignment.create({
    data: {
      courseId: data.courseId,
      title: data.title,
      description: data.description,
      deadline,
    },
    include: {
      course: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
    },
  });
  return toAssignmentDTO(assignment);
}

export async function updateAssignment(user: SessionUser, id: number, input: unknown) {
  const data = parseOrThrow(updateAssignmentSchema, input);

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: { _count: { select: { submissions: true } } },
  });
  if (!assignment) throw Errors.notFound("Zadatak nije pronađen.");
  await teacherCourseOrThrow(assignment.courseId, user.id);

  const hasSubmissions = assignment._count.submissions > 0;

  if (data.title !== undefined || data.description !== undefined) {
    if (hasSubmissions) {
      throw Errors.conflict(
        "Naziv i opis zadatka se ne mogu menjati nakon prve predaje.",
      );
    }
  }

  const update: { title?: string; description?: string; deadline?: Date } = {};
  if (data.title !== undefined) update.title = data.title;
  if (data.description !== undefined) update.description = data.description;
  if (data.deadline !== undefined) {
    const newDeadline = parseDeadlineOrThrow(data.deadline);
    // Rok se može samo produžiti: novi rok > stari i u budućnosti.
    if (newDeadline.getTime() <= assignment.deadline.getTime()) {
      throw Errors.validation("Rok se može samo produžiti.", {
        deadline: "Novi rok mora biti kasniji od trenutnog.",
      });
    }
    if (newDeadline.getTime() <= Date.now()) {
      throw Errors.validation("Rok mora biti u budućnosti.", {
        deadline: "Rok mora biti budući datum i vreme.",
      });
    }
    update.deadline = newDeadline;
  }

  const updated = await prisma.assignment.update({
    where: { id },
    data: update,
    include: {
      course: { include: { teacher: { select: { id: true, firstName: true, lastName: true } } } },
    },
  });
  return toAssignmentDTO(updated);
}

export async function deleteAssignment(user: SessionUser, id: number) {
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: { _count: { select: { submissions: true } } },
  });
  if (!assignment) throw Errors.notFound("Zadatak nije pronađen.");
  await teacherCourseOrThrow(assignment.courseId, user.id);

  if (assignment._count.submissions > 0) {
    throw Errors.conflict("Zadatak sa predajama ne može se obrisati.");
  }

  await prisma.assignment.delete({ where: { id } });
}

export async function listSubmissionsRoster(user: SessionUser, assignmentId: number) {
  const serverNow = new Date();

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { course: { select: { id: true, name: true, teacherId: true } } },
  });
  if (!assignment) throw Errors.notFound("Zadatak nije pronađen.");
  if (assignment.course.teacherId !== user.id) {
    throw Errors.forbidden("Nemate pristup ovom zadatku.");
  }

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: assignment.courseId },
    include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } },
    orderBy: { student: { lastName: "asc" } },
  });

  const submissions = await prisma.submission.findMany({
    where: { assignmentId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      assignment: { include: { course: { select: { id: true, name: true } } } },
      gradedBy: { select: { id: true, firstName: true, lastName: true } },
      report: true,
    },
  });

  const byStudent = new Map(submissions.map((s) => [s.studentId, s]));

  const data = enrollments.map((e) => {
    const sub = byStudent.get(e.student.id) ?? null;
    const status = deriveSubmissionStatus(
      sub !== null,
      (sub?.grade ?? null) !== null,
      assignment.deadline,
      serverNow,
    );
    return toRosterSubmissionDTO({
      student: e.student,
      submission: sub,
      status,
    });
  });

  return { data, meta: { serverNow: toIso(serverNow) } };
}
