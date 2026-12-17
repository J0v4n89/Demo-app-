import { apiHandler } from "@/lib/handler";
import { refreshScanController } from "@/controllers/plagiarism";

export const POST = apiHandler((req, ctx) => refreshScanController(req, ctx));
