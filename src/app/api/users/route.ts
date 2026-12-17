import { apiHandler } from "@/lib/handler";
import { listUsersController, createUserController } from "@/controllers/users";

export const GET = apiHandler((req) => listUsersController(req));
export const POST = apiHandler((req) => createUserController(req));
