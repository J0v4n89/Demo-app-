import { apiHandler } from "@/lib/handler";
import { listEnrollmentsController, enrollStudentController } from "@/controllers/courses";

export const GET = apiHandler((req, ctx) => listEnrollmentsController(req, ctx));
export const POST = apiHandler((req, ctx) => enrollStudentController(req, ctx));
