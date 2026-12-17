import { apiHandler } from "@/lib/handler";
import { registerController } from "@/controllers/auth";

export const POST = apiHandler((req) => registerController(req));
