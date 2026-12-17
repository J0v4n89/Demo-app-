import { apiHandler } from "@/lib/handler";
import { listSubmissionsController, createSubmissionController } from "@/controllers/submissions";

export const GET = apiHandler((req) => listSubmissionsController(req));
export const POST = apiHandler((req) => createSubmissionController(req));
