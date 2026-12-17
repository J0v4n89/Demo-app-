import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { jsPDF } from "jspdf";

// Minimalni .env loader (seed se pokreće preko tsx, ne kroz Next).
function loadDotEnv(file = ".env") {
  const p = path.resolve(process.cwd(), file);
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf-8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadDotEnv();

const prisma = new PrismaClient();
const DEMO_PASSWORD = "lozinka123";

async function upsertUser(
  email: string,
  firstName: string,
  lastName: string,
  role: Role,
  password: string,
) {
  const passwordHash = await bcrypt.hash(password, 12);
  return prisma.user.upsert({
    where: { email },
    update: { firstName, lastName, role, passwordHash, isActive: true },
    create: { email, firstName, lastName, role, passwordHash, isActive: true },
  });
}

async function enroll(studentId: number, courseId: number) {
  await prisma.enrollment.upsert({
    where: { studentId_courseId: { studentId, courseId } },
    update: {},
    create: { studentId, courseId },
  });
}

async function upsertAssignment(
  courseId: number,
  title: string,
  description: string,
  deadline: Date,
) {
  const existing = await prisma.assignment.findFirst({ where: { courseId, title } });
  if (existing) {
    return prisma.assignment.update({
      where: { id: existing.id },
      data: { description, deadline },
    });
  }
  return prisma.assignment.create({ data: { courseId, title, description, deadline } });
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@example.test";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "admin1234";

  const admin = await upsertUser(adminEmail, "Ana", "Administrator", Role.ADMIN, adminPassword);
  const petar = await upsertUser("petar@example.test", "Petar", "Petrović", Role.TEACHER, DEMO_PASSWORD);
  const milan = await upsertUser("milan@example.test", "Milan", "Milanović", Role.TEACHER, DEMO_PASSWORD);
  const jovan = await upsertUser("jovan@example.test", "Jovan", "Jovanović", Role.STUDENT, DEMO_PASSWORD);
  const marko = await upsertUser("marko@example.test", "Marko", "Marković", Role.STUDENT, DEMO_PASSWORD);
  const nikola = await upsertUser("nikola@example.test", "Nikola", "Nikolić", Role.STUDENT, DEMO_PASSWORD);

  const course1 = await prisma.course.upsert({
    where: { name: "Internet tehnologije" },
    update: { teacherId: petar.id },
    create: { name: "Internet tehnologije", teacherId: petar.id },
  });
  const course2 = await prisma.course.upsert({
    where: { name: "Baze podataka" },
    update: { teacherId: milan.id },
    create: { name: "Baze podataka", teacherId: milan.id },
  });

  await enroll(jovan.id, course1.id);
  await enroll(marko.id, course1.id);
  await enroll(jovan.id, course2.id);
  await enroll(nikola.id, course2.id);

  const now = new Date();
  const in3 = new Date(now.getTime() + 3 * 24 * 3600 * 1000);
  const in7 = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
  const past = new Date(now.getTime() - 2 * 24 * 3600 * 1000);

  const a1 = await upsertAssignment(
    course1.id,
    "Projektna dokumentacija",
    "Pripremite projektnu dokumentaciju za seminarski projekat iz Internet tehnologija. Dokument treba da sadrži opis problema, arhitekturu i plan implementacije.",
    in3,
  );
  const a2 = await upsertAssignment(
    course2.id,
    "SQL upiti",
    "Napišite skup SQL upita nad relacionom šemom iz vežbi: SELECT sa uslovima, JOIN, GROUP BY i podupiti.",
    in7,
  );
  await upsertAssignment(
    course1.id,
    "Stari seminarski rad",
    "Demonstracioni zadatak sa isteklim rokom za prikaz statusa „Nije predato u roku“.",
    past,
  );

  // Jedna sintetička predaja (Jovan → Projektna dokumentacija) sa stvarnim PDF fajlom.
  const existingSub = await prisma.submission.findUnique({
    where: { studentId_assignmentId: { studentId: jovan.id, assignmentId: a1.id } },
  });
  if (!existingSub) {
    const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "./storage/uploads");
    fs.mkdirSync(uploadDir, { recursive: true });

    const doc = new jsPDF();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.text("AcademicHub - sinteticki demo rad", 20, 20);
    doc.setFontSize(11);
    doc.text("Ovo je generisan demo dokument za testiranje aplikacije.", 20, 32);
    doc.text("Koristi se iskljucivo za lokalnu demonstraciju.", 20, 40);

    const buf = Buffer.from(doc.output("arraybuffer"));
    const storageKey = `${crypto.randomUUID()}.pdf`;
    fs.writeFileSync(path.join(uploadDir, storageKey), buf);

    await prisma.submission.create({
      data: {
        studentId: jovan.id,
        assignmentId: a1.id,
        storageKey,
        fileName: "jovan-projektna-dokumentacija.pdf",
        mimeType: "application/pdf",
        fileSize: buf.length,
      },
    });
  }

  const users = { admin: admin.email, petar: petar.email, milan: milan.email, jovan: jovan.email, marko: marko.email, nikola: nikola.email };
  console.log("Seed complete.", users);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
