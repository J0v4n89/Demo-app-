import { apiHandler } from "@/lib/handler";
import { listTeachersController } from "@/controllers/users";

export const GET = apiHandler((req) => listTeachersController(req));
