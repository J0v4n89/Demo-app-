import { apiHandler } from "@/lib/handler";
import { updateCourseController, deleteCourseController } from "@/controllers/courses";

export const PATCH = apiHandler((req, ctx) => updateCourseController(req, ctx));
export const DELETE = apiHandler((req, ctx) => deleteCourseController(req, ctx));
