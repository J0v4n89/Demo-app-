import { apiHandler } from "@/lib/handler";
import { unenrollStudentController } from "@/controllers/courses";

export const DELETE = apiHandler((req, ctx) => unenrollStudentController(req, ctx));
