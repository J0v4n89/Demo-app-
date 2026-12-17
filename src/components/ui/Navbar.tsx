"use client";

import { useRouter } from "next/navigation";
import type { UserDTO } from "@/types";
import { apiPost } from "@/lib/api-client";
import { Button } from "./Button";

export function Navbar({ user }: { user: UserDTO | null }) {
  const router = useRouter();

  async function logout() {
    try {
      await apiPost("/api/auth/logout");
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <nav className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3">
        <button onClick={() => router.push("/")} className="text-lg font-semibold text-brand">
          AcademicHub
        </button>
        {user ? (
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-ink sm:inline">
              {user.firstName} {user.lastName}
            </span>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
              {user.role}
            </span>
            <Button variant="secondary" onClick={logout}>
              Odjavi se
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => router.push("/login")}>
              Prijava
            </Button>
            <Button variant="primary" onClick={() => router.push("/register")}>
              Registracija
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
}
