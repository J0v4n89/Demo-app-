import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  const body = {
    success: false,
    error: { code, message, ...(fields ? { fields } : {}) },
  };
  return NextResponse.json(body, { status });
}

export function successResponse<T>(data: T, status = 200, meta?: Record<string, unknown>) {
  const body: Record<string, unknown> = { success: true, data };
  if (meta) body.meta = meta;
  return NextResponse.json(body, { status });
}

// Mapira poznate Prisma greške (unique, FK) u konzistentne 409.
export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;

  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") {
      const target = Array.isArray(e.meta?.target) ? (e.meta.target as string[]).join(", ") : "";
      return new ApiError(409, "CONFLICT", "Već postoji zapis sa istim jedinstvenim vrednostima.", {
        field: target,
      });
    }
    if (e.code === "P2003") {
      return new ApiError(409, "CONFLICT", "Operacija nije dozvoljena zbog povezanih zapisa.");
    }
    if (e.code === "P2025") {
      return new ApiError(404, "NOT_FOUND", "Resurs nije pronađen.");
    }
  }

  console.error("[unexpected]", e);
  return new ApiError(500, "INTERNAL_ERROR", "Došlo je do neočekivane greške.");
}

export function handleApiError(e: unknown) {
  const err = toApiError(e);
  return errorResponse(err.status, err.code, err.message, err.fields);
}

export const Errors = {
  unauthenticated: () => new ApiError(401, "UNAUTHENTICATED", "Niste prijavljeni."),
  forbidden: (msg = "Nemate dozvolu za ovu akciju.") => new ApiError(403, "FORBIDDEN", msg),
  notFound: (msg = "Resurs nije pronađen.") => new ApiError(404, "NOT_FOUND", msg),
  conflict: (msg: string) => new ApiError(409, "CONFLICT", msg),
  validation: (msg: string, fields?: Record<string, string>) =>
    new ApiError(422, "VALIDATION_ERROR", msg, fields),
  badRequest: (msg: string) => new ApiError(400, "BAD_REQUEST", msg),
};
