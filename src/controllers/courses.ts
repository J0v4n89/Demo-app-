import { NextRequest } from "next/server";
import { requireAdmin, requireAuth, requireCourseTeacher } from "@/lib/permissions";
import {
  listCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  listEnrollments,
  enrollStudent,
  unenrollStudent,
} from "@/services/courses";
import { successResponse, Errors } from "@/lib/errors";
import { parsePositiveIntParam } from "@/lib/validation";
import { readJson } from "@/lib/handler";

export async function listCoursesController(req: NextRequest) {
  const user = await requireAuth();
  const data = await listCourses(user);
  return successResponse(data, 200);
}

export async function createCourseController(req: NextRequest) {
  await requireAdmin();
  const body = await readJson(req);
  const course = await createCourse(body);
  return successResponse(course, 201);
}

export async function updateCourseController(req: NextRequest, ctx: { params: Record<string, string> }) {
  await requireAdmin();
  const id = parsePositiveIntParam(ctx.params.id);
  const body = await readJson(req);
  const course = await updateCourse(id, body);
  return successResponse(course, 200);
}

export async function deleteCourseController(req: NextRequest, ctx: { params: Record<string, string> }) {
  await requireAdmin();
  const id = parsePositiveIntParam(ctx.params.id);
  await deleteCourse(id);
  return successResponse(null, 200);
}

export async function listEnrollmentsController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  const courseId = parsePositiveIntParam(ctx.params.id);
  if (user.role === "TEACHER") {
    await requireCourseTeacher(courseId, user.id);
  } else if (user.role !== "ADMIN") {
    throw Errors.forbidden("Nemate pristup listi upisanih studenata.");
  }
  const data = await listEnrollments(courseId);
  return successResponse(data, 200);
}

export async function enrollStudentController(req: NextRequest, ctx: { params: Record<string, string> }) {
  await requireAdmin();
  const courseId = parsePositiveIntParam(ctx.params.id);
  const body = await readJson(req);
  const enrollment = await enrollStudent(courseId, body);
  return successResponse(enrollment, 201);
}

export async function unenrollStudentController(
  req: NextRequest,
  ctx: { params: Record<string, string> },
) {
  await requireAdmin();
  const courseId = parsePositiveIntParam(ctx.params.id);
  const studentId = parsePositiveIntParam(ctx.params.studentId);
  await unenrollStudent(courseId, studentId);
  return successResponse(null, 200);
}
