import { prisma } from "@/lib/prisma";
import { createCourseSchema, updateCourseSchema, enrollSchema, parseOrThrow } from "@/lib/validation";
import { Errors } from "@/lib/errors";
import { toCourseDTO } from "./dto";
import type { SessionUser } from "@/lib/auth";

async function activeTeacherOrThrow(teacherId: number) {
  const teacher = await prisma.user.findUnique({ where: { id: teacherId } });
  if (!teacher || teacher.role !== "TEACHER" || !teacher.isActive) {
    throw Errors.validation("Nastavnik mora biti aktivan TEACHER korisnik.", {
      teacherId: "Izaberite aktivnog nastavnika.",
    });
  }
  return teacher;
}

const courseInclude = {
  teacher: { select: { id: true, firstName: true, lastName: true } },
  _count: { select: { enrollments: true, assignments: true } },
};

export async function listCourses(user: SessionUser) {
  let where = {};
  if (user.role === "TEACHER") {
    where = { teacherId: user.id };
  } else if (user.role === "STUDENT") {
    where = { enrollments: { some: { studentId: user.id } } };
  }
  // ADMIN: svi predmeti.

  const courses = await prisma.course.findMany({
    where,
    include: courseInclude,
    orderBy: { name: "asc" },
  });
  return courses.map(toCourseDTO);
}

export async function createCourse(input: unknown) {
  const data = parseOrThrow(createCourseSchema, input);
  await activeTeacherOrThrow(data.teacherId);

  const existing = await prisma.course.findUnique({ where: { name: data.name } });
  if (existing) throw Errors.conflict("Predmet sa ovim nazivom već postoji.");

  const course = await prisma.course.create({
    data: { name: data.name, teacherId: data.teacherId },
    include: courseInclude,
  });
  return toCourseDTO(course);
}

export async function updateCourse(id: number, input: unknown) {
  const data = parseOrThrow(updateCourseSchema, input);

  const course = await prisma.course.findUnique({ where: { id } });
  if (!course) throw Errors.notFound("Predmet nije pronađen.");

  const update: { name?: string; teacherId?: number } = {};
  if (data.name !== undefined && data.name !== course.name) {
    const dup = await prisma.course.findUnique({ where: { name: data.name } });
    if (dup) throw Errors.conflict("Predmet sa ovim nazivom već postoji.");
    update.name = data.name;
  }
  if (data.teacherId !== undefined && data.teacherId !== course.teacherId) {
    await activeTeacherOrThrow(data.teacherId);
    update.teacherId = data.teacherId;
  }

  const updated = await prisma.course.update({
    where: { id },
    data: update,
    include: courseInclude,
  });
  return toCourseDTO(updated);
}

export async function deleteCourse(id: number) {
  const course = await prisma.course.findUnique({
    where: { id },
    include: { _count: { select: { assignments: true } } },
  });
  if (!course) throw Errors.notFound("Predmet nije pronađen.");
  if (course._count.assignments > 0) {
    throw Errors.conflict("Predmet sa zadacima ne može se obrisati.");
  }

  // Ukloni upise i predmet u jednoj transakciji.
  await prisma.$transaction([
    prisma.enrollment.deleteMany({ where: { courseId: id } }),
    prisma.course.delete({ where: { id } }),
  ]);
}

export async function listEnrollments(courseId: number) {
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId },
    include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } },
    orderBy: { student: { lastName: "asc" } },
  });
  return enrollments.map((e) => e.student);
}

export async function enrollStudent(courseId: number, input: unknown) {
  const data = parseOrThrow(enrollSchema, input);
  const student = await prisma.user.findUnique({ where: { id: data.studentId } });
  if (!student || student.role !== "STUDENT" || !student.isActive) {
    throw Errors.validation("Student mora biti aktivan STUDENT korisnik.", {
      studentId: "Izaberite aktivnog studenta.",
    });
  }

  const existing = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: data.studentId, courseId } },
  });
  if (existing) throw Errors.conflict("Student je već upisan na ovaj predmet.");

  return prisma.enrollment.create({
    data: { studentId: data.studentId, courseId },
  });
}

export async function unenrollStudent(courseId: number, studentId: number) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
  });
  if (!enrollment) throw Errors.notFound("Upis nije pronađen.");

  // Ne sme se ukloniti upis ako student ima bar jednu predaju na tom predmetu.
  const submissions = await prisma.submission.count({
    where: { studentId, assignment: { courseId } },
  });
  if (submissions > 0) {
    throw Errors.conflict(
      "Student već ima predaju na ovom predmetu, pa se upis ne može ukloniti.",
    );
  }

  await prisma.enrollment.delete({
    where: { studentId_courseId: { studentId, courseId } },
  });
}
