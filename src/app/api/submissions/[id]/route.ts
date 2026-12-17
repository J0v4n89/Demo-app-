import { apiHandler } from "@/lib/handler";
import { getSubmissionController, replaceSubmissionController } from "@/controllers/submissions";

export const GET = apiHandler((req, ctx) => getSubmissionController(req, ctx));
export const PATCH = apiHandler((req, ctx) => replaceSubmissionController(req, ctx));
