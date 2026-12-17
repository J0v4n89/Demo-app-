import { NextResponse } from "next/server";
import { requireAuth, requireSubmissionAccess } from "@/lib/permissions";
import { readFileByKey } from "@/services/storage";
import { errorResponse } from "@/lib/errors";
import { parsePositiveIntParam } from "@/lib/validation";

export async function downloadSubmissionFile(ctx: { params: Record<string, string> }) {
  const user = await requireAuth();
  const id = parsePositiveIntParam(ctx.params.id);

  // Ponovo proverava prava (autor ili odgovorni nastavnik); admin nema pristup.
  const submission = await requireSubmissionAccess(id, user);

  const file = readFileByKey(submission.storageKey);
  if (!file) {
    return errorResponse(404, "NOT_FOUND", "Dokument nije dostupan.");
  }

  const ascii = submission.fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "'");
  const encoded = encodeURIComponent(submission.fileName);

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": submission.mimeType,
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`,
      "Content-Length": String(file.buffer.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
