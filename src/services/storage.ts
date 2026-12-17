import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getConfig, MAX_FILE_SIZE } from "@/lib/config";
import { ApiError, Errors } from "@/lib/errors";

const ALLOWED = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
} as const;

type AllowedMime = keyof typeof ALLOWED;

export interface FileLike {
  name: string;
  type: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export function isFileLike(v: unknown): v is FileLike {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as FileLike).arrayBuffer === "function" &&
    typeof (v as FileLike).name === "string"
  );
}

export interface StoredFile {
  buffer: Buffer;
  fileName: string; // originalno ime (samo za prikaz, bez putanje)
  mimeType: AllowedMime;
  size: number;
}

function uploadDir(): string {
  return path.resolve(process.cwd(), getConfig().uploadDir);
}

function ensureUploadDir(): string {
  const dir = uploadDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function looksLikePdf(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

function looksLikeDocx(buf: Buffer): boolean {
  // DOCX je ZIP: PK\x03\x04 magični broj + OOXML struktura.
  if (buf.length < 4 || buf.readUInt32LE(0) !== 0x04034b50) return false;
  const head = buf.subarray(0, Math.min(buf.length, 64 * 1024)).toString("latin1");
  return head.includes("[Content_Types].xml") && head.includes("word/document.xml");
}

function sniffMime(buf: Buffer): AllowedMime | null {
  if (looksLikePdf(buf)) return "application/pdf";
  if (looksLikeDocx(buf)) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

function safeBaseName(name: string): string {
  // Čuva originalno ime bez putanje (klijent ne sme odrediti putanju).
  const base = path.basename(name).replace(/[\r\n]/g, "").slice(0, 255);
  return base || "document";
}

export async function validateAndReadFile(file: FileLike): Promise<StoredFile> {
  if (file.size <= 0) throw Errors.validation("Fajl je prazan.", { file: "Fajl je prazan." });
  if (file.size > MAX_FILE_SIZE) {
    throw new ApiError(413, "FILE_TOO_LARGE", "Fajl je veći od dozvoljenih 10 MiB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileName = safeBaseName(file.name);
  const ext = (fileName.match(/\.([a-zA-Z0-9]+)$/)?.[1] ?? "").toLowerCase();
  const declared = file.type;

  const sniffed = sniffMime(buffer);
  if (!sniffed) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Dozvoljeni su samo PDF i DOCX fajlovi.");
  }

  // Deklarisani tip (ako postoji) i ekstenzija moraju biti saglasni sa sadržajem.
  const expectedExt = ALLOWED[sniffed];
  if (ext && ext !== expectedExt.slice(1)) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Ekstenzija fajla ne odgovara njegovom sadržaju.");
  }
  if (declared && declared !== "application/octet-stream" && declared !== sniffed) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Tip fajla ne odgovara njegovom sadržaju.");
  }

  return { buffer, fileName, mimeType: sniffed, size: file.size };
}

export function saveFile(buffer: Buffer, mimeType: AllowedMime): string {
  const dir = ensureUploadDir();
  const ext = ALLOWED[mimeType];
  const storageKey = `${crypto.randomUUID()}${ext}`;
  const target = path.join(dir, storageKey);
  if (!target.startsWith(dir + path.sep)) {
    throw new Error("Invalid storage path");
  }
  fs.writeFileSync(target, buffer);
  return storageKey;
}

export function readFileByKey(storageKey: string): { buffer: Buffer; path: string } | null {
  const dir = uploadDir();
  const target = path.resolve(dir, storageKey);
  if (!target.startsWith(dir + path.sep) && target !== dir) return null;
  if (!fs.existsSync(target)) return null;
  return { buffer: fs.readFileSync(target), path: target };
}

export function deleteFileByKey(storageKey: string): void {
  const file = readFileByKey(storageKey);
  if (!file) return;
  try {
    fs.unlinkSync(file.path);
  } catch (e) {
    // Ne vraćaj unazad uspešan DB upis samo zbog neuspelog unlink-a.
    console.error("[storage] unlink failed (cleanup needed):", storageKey);
  }
}
