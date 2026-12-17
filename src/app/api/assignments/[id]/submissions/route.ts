import { apiHandler } from "@/lib/handler";
import { listSubmissionsRosterController } from "@/controllers/assignments";

export const GET = apiHandler((req, ctx) => listSubmissionsRosterController(req, ctx));
