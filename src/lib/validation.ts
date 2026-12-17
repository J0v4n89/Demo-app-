import { z } from "zod";
import { ApiError, Errors } from "./errors";

// --- Zajednički fragmenti ---
const nameSchema = z
  .string()
  .trim()
  .min(2, "Ime i prezime moraju imati najmanje 2 znaka.")
  .max(80, "Ime i prezime mogu imati najviše 80 znakova.");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Neispravna e-mail adresa.")
  .max(254, "E-mail adresa je predugačka.");

const passwordSchema = z
  .string()
  .min(8, "Lozinka mora imati najmanje 8 znakova.")
  .max(72, "Lozinka može imati najviše 72 bajta (bcrypt limit).");

const positiveInt = z.coerce
  .number()
  .int("Mora biti ceo broj.")
  .positive("Mora biti pozitivan ceo broj.");

// --- Autentifikacija ---
export const registerSchema = z
  .object({
    firstName: nameSchema,
    lastName: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((d) => d.password === d.confirmPassword, {
    message: "Lozinke se ne poklapaju.",
    path: ["confirmPassword"],
  });

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, "Lozinka je obavezna."),
  })
  .strict();

// --- Korisnici (admin) ---
export const createUserSchema = z
  .object({
    firstName: nameSchema,
    lastName: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(["TEACHER", "STUDENT"]),
  })
  .strict();

export const updateUserSchema = z
  .object({
    firstName: nameSchema.optional(),
    lastName: nameSchema.optional(),
    email: emailSchema.optional(),
    isActive: z.boolean().optional(),
    password: passwordSchema.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Nema polja za izmenu." });

// --- Predmeti ---
export const createCourseSchema = z
  .object({
    name: z.string().trim().min(3, "Naziv mora imati najmanje 3 znaka.").max(120, "Naziv je predugačak."),
    teacherId: positiveInt,
  })
  .strict();

export const updateCourseSchema = z
  .object({
    name: z.string().trim().min(3).max(120).optional(),
    teacherId: positiveInt.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Nema polja za izmenu." });

export const enrollSchema = z
  .object({ studentId: positiveInt })
  .strict();

// --- Zadaci ---
export const createAssignmentSchema = z
  .object({
    courseId: positiveInt,
    title: z.string().trim().min(3, "Naziv mora imati najmanje 3 znaka.").max(150, "Naziv je predugačak."),
    description: z.string().trim().min(1, "Opis je obavezan.").max(5000, "Opis može imati najviše 5000 znakova."),
    deadline: z.string().min(1, "Rok je obavezan."),
  })
  .strict();

export const updateAssignmentSchema = z
  .object({
    title: z.string().trim().min(3).max(150).optional(),
    description: z.string().trim().min(1).max(5000).optional(),
    deadline: z.string().min(1).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Nema polja za izmenu." });

// --- Ocena ---
export const gradeSchema = z
  .object({
    grade: z.number().int("Ocena mora biti ceo broj.").min(5).max(10),
    feedback: z.string().max(2000, "Komentar može imati najviše 2000 znakova.").nullable().optional(),
  })
  .strict();

// --- Pomoćne funkcije ---
type AnySchema = z.ZodTypeAny;

export function parseOrThrow<T>(schema: AnySchema, input: unknown): z.infer<AnySchema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join(".") || "body";
      if (!fields[key]) fields[key] = issue.message;
    }
    throw Errors.validation("Proverite unesene podatke.", fields);
  }
  return result.data;
}

export function parseJsonBodyOrThrow(schema: AnySchema, body: unknown) {
  return parseOrThrow(schema, body);
}

export function parsePositiveIntParam(value: string | undefined): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ApiError(400, "BAD_REQUEST", "Neispravan identifikator.");
  }
  return parsed;
}

export function isValidEmail(s: string): boolean {
  return emailSchema.safeParse(s).success;
}

export function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}
