import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { SESSION_COOKIE, SESSION_TTL_MS } from "./config";

export type SessionUser = {
  id: number;
  email: string;
  role: "ADMIN" | "TEACHER" | "STUDENT";
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: Date;
};

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function sessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_MS);
}

export async function createSessionRow(userId: number) {
  const token = generateSessionToken();
  const expiresAt = sessionExpiry();
  await prisma.session.create({
    data: {
      id: crypto.randomUUID(),
      tokenHash: hashToken(token),
      userId,
      expiresAt,
    },
  });
  // Lokalno čišćenje isteklih sesija pri kreiranju nove.
  await prisma.session
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch(() => undefined);
  return { token, expiresAt };
}

export async function revokeSessionByToken(token: string | undefined) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function revokeAllSessions(userId: number) {
  await prisma.session.deleteMany({ where: { userId } });
}

function setCookie(res: NextResponse, name: string, value: string, maxAge: number) {
  res.cookies.set({
    name,
    value,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.APP_URL?.startsWith("https"),
    path: "/",
    maxAge,
  });
}

export function setSessionCookie(res: NextResponse, token: string, expiresAt: Date) {
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
  setCookie(res, SESSION_COOKIE, token, maxAge);
}

export function clearSessionCookie(res: NextResponse) {
  setCookie(res, SESSION_COOKIE, "", 0);
}

// Vraća prijavljenog korisnika na osnovu kolačića sesije, ili null.
// Proverava istek, isActive i trenutnu ulogu iz baze.
export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (!session.user.isActive) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    role: session.user.role,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    isActive: session.user.isActive,
    createdAt: session.user.createdAt,
  };
}

export async function getSessionToken(): Promise<string | null> {
  return cookies().get(SESSION_COOKIE)?.value ?? null;
}
