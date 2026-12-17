import { NextRequest } from "next/server";
import { requireAuth, requireRole } from "@/lib/permissions";
import {
  listAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  listSubmissionsRoster,
} from "@/services/assignments";
import { successResponse } from "@/lib/errors";
import { parsePositiveIntParam } from "@/lib/validation";
import { readJson } from "@/lib/handler";

export async function listAssignmentsController(req: NextRequest) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER", "STUDENT"]);
  const sp = req.nextUrl.searchParams;
  const result = await listAssignments(user, {
    courseId: sp.get("courseId") ?? undefined,
    q: sp.get("q") ?? undefined,
    status: sp.get("status") ?? undefined,
    sort: sp.get("sort") ?? undefined,
  });
  return successResponse(result.data, 200, result.meta);
}

export async function createAssignmentController(req: NextRequest) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const body = await readJson(req);
  const assignment = await createAssignment(user, body);
  return successResponse(assignment, 201);
}

export async function updateAssignmentController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const id = parsePositiveIntParam(ctx.params.id);
  const body = await readJson(req);
  const assignment = await updateAssignment(user, id, body);
  return successResponse(assignment, 200);
}

export async function deleteAssignmentController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const id = parsePositiveIntParam(ctx.params.id);
  await deleteAssignment(user, id);
  return successResponse(null, 200);
}

export async function listSubmissionsRosterController(
  req: NextRequest,
  ctx: { params: Record<string, string> },
) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const id = parsePositiveIntParam(ctx.params.id);
  const result = await listSubmissionsRoster(user, id);
  return successResponse(result.data, 200, result.meta);
}
