import { NextRequest } from "next/server";
import { requireAuth, requireRole } from "@/lib/permissions";
import {
  createSubmission,
  replaceSubmission,
  gradeSubmission,
  getSubmission,
  listSubmissions,
} from "@/services/submissions";
import { successResponse } from "@/lib/errors";
import { parsePositiveIntParam } from "@/lib/validation";
import { readJson } from "@/lib/handler";

export async function listSubmissionsController(req: NextRequest) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER", "STUDENT"]);
  const sp = req.nextUrl.searchParams;
  const data = await listSubmissions(user, {
    courseId: sp.get("courseId") ?? undefined,
    assignmentId: sp.get("assignmentId") ?? undefined,
  });
  return successResponse(data, 200);
}

export async function createSubmissionController(req: NextRequest) {
  const user = await requireAuth();
  requireRole(user, ["STUDENT"]);
  const formData = await req.formData();
  const submission = await createSubmission(user, formData);
  return successResponse(submission, 201);
}

export async function getSubmissionController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  const id = parsePositiveIntParam(ctx.params.id);
  const submission = await getSubmission(user, id);
  return successResponse(submission, 200);
}

export async function replaceSubmissionController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  requireRole(user, ["STUDENT"]);
  const id = parsePositiveIntParam(ctx.params.id);
  const formData = await req.formData();
  const submission = await replaceSubmission(user, id, formData);
  return successResponse(submission, 200);
}

export async function gradeSubmissionController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const id = parsePositiveIntParam(ctx.params.id);
  const body = await readJson(req);
  const submission = await gradeSubmission(user, id, body);
  return successResponse(submission, 200);
}
