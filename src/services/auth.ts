import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  createSessionRow,
  revokeSessionByToken,
  getCurrentUser,
  getSessionToken,
} from "@/lib/auth";
import { registerSchema, loginSchema, parseOrThrow, normalizeEmail } from "@/lib/validation";
import { ApiError, Errors } from "@/lib/errors";
import { toUserDTO } from "./dto";

// Jednostavan in-memory rate limiter za login (lokalni MVP; nije distribuirano rešenje).
// Dokumentovano u README: pet neuspelih pokušaja po e-mail adresi u 15 minuta.
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;

function checkLoginRateLimit(email: string) {
  const key = normalizeEmail(email);
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (rec && rec.resetAt > now && rec.count >= LOGIN_MAX_ATTEMPTS) {
    throw new ApiError(429, "RATE_LIMITED", "Previše pokušaja prijave. Pokušajte ponovo kasnije.");
  }
}

function recordLoginFailure(email: string) {
  const key = normalizeEmail(email);
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || rec.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

function recordLoginSuccess(email: string) {
  loginAttempts.delete(normalizeEmail(email));
}

export async function register(input: unknown) {
  const data = parseOrThrow(registerSchema, input);
  const email = normalizeEmail(data.email);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw Errors.conflict("Korisnik sa ovom e-mail adresom već postoji.");
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await prisma.user.create({
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      email,
      passwordHash,
      role: "STUDENT",
      isActive: true,
    },
  });

  return toUserDTO(user);
}

export async function login(input: unknown) {
  const data = parseOrThrow(loginSchema, input);
  const email = normalizeEmail(data.email);

  checkLoginRateLimit(email);

  const user = await prisma.user.findUnique({ where: { email } });
  const valid =
    user && user.isActive && (await bcrypt.compare(data.password, user.passwordHash));

  if (!valid) {
    recordLoginFailure(email);
    throw new ApiError(401, "INVALID_CREDENTIALS", "Neispravni podaci za prijavu.");
  }

  recordLoginSuccess(email);
  const { token, expiresAt } = await createSessionRow(user.id);
  return { user: toUserDTO(user), token, expiresAt };
}

export async function logout() {
  const token = await getSessionToken();
  await revokeSessionByToken(token ?? undefined);
}

export async function me() {
  const user = await getCurrentUser();
  if (!user) return null;
  return toUserDTO({
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  });
}
