import { NextRequest } from "next/server";
import { requireAuth, requireRole } from "@/lib/permissions";
import { startScan, refreshScan, getReport } from "@/services/plagiarism";
import { successResponse } from "@/lib/errors";
import { parsePositiveIntParam } from "@/lib/validation";
import { readJson } from "@/lib/handler";

export async function startScanController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const id = parsePositiveIntParam(ctx.params.id);
  const body = (await readJson(req)) as { force?: boolean };
  const result = await startScan(user, id, body.force === true);
  return successResponse(result.report, result.status);
}

export async function refreshScanController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  requireRole(user, ["TEACHER"]);
  const id = parsePositiveIntParam(ctx.params.id);
  const report = await refreshScan(user, id);
  return successResponse(report, 200);
}

export async function getReportController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  const id = parsePositiveIntParam(ctx.params.id);
  const report = await getReport(user, id);
  return successResponse(report, 200);
}
