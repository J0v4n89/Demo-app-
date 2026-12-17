import { apiHandler } from "@/lib/handler";
import { updateAssignmentController, deleteAssignmentController } from "@/controllers/assignments";

export const PATCH = apiHandler((req, ctx) => updateAssignmentController(req, ctx));
export const DELETE = apiHandler((req, ctx) => deleteAssignmentController(req, ctx));
