import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "./errors";

type RouteContext = { params: Record<string, string> };

export function apiHandler(
  fn: (req: NextRequest, ctx: RouteContext) => Promise<NextResponse>,
) {
  return async (req: NextRequest, ctx: RouteContext) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      return handleApiError(e);
    }
  };
}

// Čita JSON telo (ili prazan objekat ako nema tela).
export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
