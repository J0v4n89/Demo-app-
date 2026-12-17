import { apiHandler } from "@/lib/handler";
import { loginController } from "@/controllers/auth";

export const POST = apiHandler((req) => loginController(req));
