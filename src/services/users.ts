import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createUserSchema, updateUserSchema, parseOrThrow, normalizeEmail } from "@/lib/validation";
import { Errors } from "@/lib/errors";
import { revokeAllSessions } from "@/lib/auth";
import { toUserDTO } from "./dto";
import type { SessionUser } from "@/lib/auth";

export async function listUsers(query: {
  role?: string;
  isActive?: string;
  q?: string;
}) {
  const where: Record<string, unknown> = {};
  if (query.role === "ADMIN" || query.role === "TEACHER" || query.role === "STUDENT") {
    where.role = query.role;
  }
  if (query.isActive === "true") where.isActive = true;
  if (query.isActive === "false") where.isActive = false;
  if (query.q && query.q.trim()) {
    const q = query.q.trim();
    where.OR = [
      { firstName: { contains: q } },
      { lastName: { contains: q } },
      { email: { contains: q } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { id: "asc" },
  });
  return users.map(toUserDTO);
}

export async function createUser(input: unknown) {
  const data = parseOrThrow(createUserSchema, input);
  const email = normalizeEmail(data.email);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw Errors.conflict("Korisnik sa ovom e-mail adresom već postoji.");

  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await prisma.user.create({
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      email,
      passwordHash,
      role: data.role,
      isActive: true,
    },
  });
  return toUserDTO(user);
}

export async function updateUser(id: number, input: unknown, actor: SessionUser) {
  const data = parseOrThrow(updateUserSchema, input);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw Errors.notFound("Korisnik nije pronađen.");

  // Email normalizacija i provera jedinstvenosti.
  const update: Record<string, unknown> = {};
  if (data.firstName !== undefined) update.firstName = data.firstName;
  if (data.lastName !== undefined) update.lastName = data.lastName;
  if (data.email !== undefined) {
    const email = normalizeEmail(data.email);
    if (email !== target.email) {
      const dup = await prisma.user.findUnique({ where: { email } });
      if (dup && dup.id !== id) throw Errors.conflict("E-mail adresa je već zauzeta.");
    }
    update.email = email;
  }

  if (data.password !== undefined) {
    update.passwordHash = await bcrypt.hash(data.password, 12);
  }

  const willDeactivate = data.isActive === false && target.isActive === true;
  if (willDeactivate) {
    // Poslednji aktivni admin i trenutno prijavljeni admin ne smeju biti deaktivirani.
    if (target.role === "ADMIN") {
      if (target.id === actor.id) {
        throw Errors.conflict("Ne možete deaktivirati sopstveni nalog.");
      }
      const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", isActive: true } });
      if (activeAdmins <= 1) {
        throw Errors.conflict("Ne možete deaktivirati poslednjeg aktivnog administratora.");
      }
    }
    // Nastavnik odgovoran za predmet mora prvo biti zamenjen.
    if (target.role === "TEACHER") {
      const responsible = await prisma.course.count({ where: { teacherId: id } });
      if (responsible > 0) {
        throw Errors.conflict(
          "Nastavnik je odgovoran za bar jedan predmet. Prvo dodelite predmet drugom nastavniku.",
        );
      }
    }
  }

  if (data.isActive !== undefined) update.isActive = data.isActive;

  const user = await prisma.user.update({ where: { id }, data: update });

  // Opozovi sesije pri promeni lozinke ili deaktivaciji.
  if (data.password !== undefined || data.isActive === false) {
    await revokeAllSessions(id);
  }

  return toUserDTO(user);
}

export async function listTeachers() {
  const teachers = await prisma.user.findMany({
    where: { role: "TEACHER", isActive: true },
    orderBy: { lastName: "asc" },
    select: { id: true, firstName: true, lastName: true, email: true, isActive: true },
  });
  return teachers;
}
