import { apiHandler } from "@/lib/handler";
import { gradeSubmissionController } from "@/controllers/submissions";

export const PATCH = apiHandler((req, ctx) => gradeSubmissionController(req, ctx));
