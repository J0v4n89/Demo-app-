// Centralno čitanje env varijabli sa validacijom.
// Next.js automatski učitava .env u runtime (i server i edge), pa ovde čitamo process.env direktno.

export function getConfig() {
  const databaseUrl = process.env.DATABASE_URL;
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const uploadDir = process.env.UPLOAD_DIR ?? "./storage/uploads";
  const plagiarismMode = process.env.PLAGIARISM_MODE === "real" ? "real" : "mock";

  if (!databaseUrl) {
    throw new Error("DATABASE_URL nije podešen. Kopiraj .env.example u .env.");
  }

  return {
    databaseUrl,
    appUrl,
    uploadDir,
    plagiarismMode: plagiarismMode as "mock" | "real",
    copyleaks: {
      email: process.env.COPYLEAKS_EMAIL ?? "",
      apiKey: process.env.COPYLEAKS_API_KEY ?? "",
      webhookSecret: process.env.COPYLEAKS_WEBHOOK_SECRET ?? "",
    },
  };
}

export const SESSION_COOKIE = "academic_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dana
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MiB
