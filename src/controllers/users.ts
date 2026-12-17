import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/permissions";
import { listUsers, createUser, updateUser, listTeachers } from "@/services/users";
import { successResponse } from "@/lib/errors";
import { parsePositiveIntParam } from "@/lib/validation";
import { readJson } from "@/lib/handler";

export async function listUsersController(req: NextRequest) {
  await requireAdmin();
  const sp = req.nextUrl.searchParams;
  const data = await listUsers({
    role: sp.get("role") ?? undefined,
    isActive: sp.get("isActive") ?? undefined,
    q: sp.get("q") ?? undefined,
  });
  return successResponse(data, 200);
}

export async function createUserController(req: NextRequest) {
  await requireAdmin();
  const body = await readJson(req);
  const user = await createUser(body);
  return successResponse(user, 201);
}

export async function updateUserController(req: NextRequest, ctx: { params: Record<string, string> }) {
  const admin = await requireAdmin();
  const id = parsePositiveIntParam(ctx.params.id);
  const body = await readJson(req);
  const user = await updateUser(id, body, admin);
  return successResponse(user, 200);
}

// Roster aktivnih nastavnika (za admin: select pri kreiranju predmeta).
export async function listTeachersController(req: NextRequest) {
  await requireAuth();
  const data = await listTeachers();
  return successResponse(data, 200);
}
