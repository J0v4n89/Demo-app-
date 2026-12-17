import { apiHandler } from "@/lib/handler";
import { listCoursesController, createCourseController } from "@/controllers/courses";

export const GET = apiHandler((req) => listCoursesController(req));
export const POST = apiHandler((req) => createCourseController(req));
