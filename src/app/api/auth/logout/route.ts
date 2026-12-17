import { apiHandler } from "@/lib/handler";
import { logoutController } from "@/controllers/auth";

export const POST = apiHandler((req) => logoutController(req));
