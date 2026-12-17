import { apiHandler } from "@/lib/handler";
import { updateUserController } from "@/controllers/users";

export const PATCH = apiHandler((req, ctx) => updateUserController(req, ctx));
