import { apiHandler } from "@/lib/handler";
import { meController } from "@/controllers/auth";

export const GET = apiHandler((req) => meController(req));
