import { apiHandler } from "@/lib/handler";
import { startScanController, getReportController } from "@/controllers/plagiarism";

export const POST = apiHandler((req, ctx) => startScanController(req, ctx));
export const GET = apiHandler((req, ctx) => getReportController(req, ctx));
