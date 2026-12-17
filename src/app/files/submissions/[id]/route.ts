import { apiHandler } from "@/lib/handler";
import { downloadSubmissionFile } from "@/controllers/files";

export const GET = apiHandler((_req, ctx) => downloadSubmissionFile(ctx));
