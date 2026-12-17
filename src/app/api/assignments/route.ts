import { apiHandler } from "@/lib/handler";
import { listAssignmentsController, createAssignmentController } from "@/controllers/assignments";

export const GET = apiHandler((req) => listAssignmentsController(req));
export const POST = apiHandler((req) => createAssignmentController(req));
