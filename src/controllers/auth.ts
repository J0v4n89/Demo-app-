import { NextRequest, NextResponse } from "next/server";
import { register, login, logout, me } from "@/services/auth";
import { successResponse } from "@/lib/errors";
import { setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { readJson } from "@/lib/handler";

export async function registerController(req: NextRequest) {
  const body = await readJson(req);
  const user = await register(body);
  return successResponse(user, 201);
}

export async function loginController(req: NextRequest) {
  const body = await readJson(req);
  const { user, token, expiresAt } = await login(body);

  const res = successResponse(user, 200);
  setSessionCookie(res, token, expiresAt);
  return res;
}

export async function logoutController(req: NextRequest) {
  await logout();
  const res = successResponse(null, 200);
  clearSessionCookie(res);
  return res;
}

export async function meController(req: NextRequest) {
  const user = await me();
  if (!user) {
    return NextResponse.json({ success: true, data: null }, { status: 200 });
  }
  return successResponse(user, 200);
}
