// Klijentski tipizirani API klijent. Svi pozivi idu preko fetch-a ka /api.
// Vraća samo `data` deo envelope-a ili baca ApiClientError.

export interface ApiClientErrorBody {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(status: number, body: ApiClientErrorBody) {
    super(body.message);
    this.status = status;
    this.code = body.code;
    this.fields = body.fields;
  }
}

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
}

async function parseBody(res: Response): Promise<unknown> {
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }
  return null;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers ?? {}),
    },
    credentials: "include",
  });

  const body = (await parseBody(res)) as Envelope<T> | { success: false; error: ApiClientErrorBody } | null;

  if (!res.ok) {
    const err = body && "error" in body ? (body as { error: ApiClientErrorBody }).error : null;
    throw new ApiClientError(res.status, {
      code: err?.code ?? "ERROR",
      message: err?.message ?? "Došlo je do greške.",
      fields: err?.fields,
    });
  }

  if (body && "success" in body && body.success) {
    return body.data as T;
  }

  return body as unknown as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return apiFetch<T>(path);
}

export async function apiPost<T>(path: string, data?: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(data ?? {}) });
}

export async function apiPatch<T>(path: string, data: unknown): Promise<T> {
  return apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(data) });
}

export async function apiDelete<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: "DELETE" });
}

export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: formData });
}

export async function apiPatchForm<T>(path: string, formData: FormData): Promise<T> {
  return apiFetch<T>(path, { method: "PATCH", body: formData });
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiClientError) return e.message;
  if (e instanceof Error) return e.message;
  return "Došlo je do neočekivane greške.";
}

export function fieldError(e: unknown, field: string): string | undefined {
  if (e instanceof ApiClientError) return e.fields?.[field];
  return undefined;
}
