"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, errorMessage } from "@/lib/api-client";
import { useMe } from "@/lib/use-me";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import type { UserDTO } from "@/types";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: meLoading } = useMe();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const u = await apiPost<UserDTO>("/api/auth/login", { email, password });
      router.replace("/" + u.role.toLowerCase());
    } catch (e) {
      setErr(errorMessage(e));
      setBusy(false);
    }
  }

  if (meLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar user={user} />
      <main className="mx-auto flex max-w-md flex-col px-4 py-16">
        <div className="card p-6">
          <h1 className="page-title">Prijava</h1>
          <p className="page-subtitle">Unesite podatke za pristup panelu</p>
          <form onSubmit={submit} className="mt-4 space-y-3">
            {err && <Alert kind="error">{err}</Alert>}
            <Input
              label="E-mail"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Lozinka"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" variant="primary" loading={busy} className="w-full">
              Prijavi se
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-ink-muted">
            Nemaš nalog?{" "}
            <a href="/register" className="text-brand hover:underline">
              Registruj se
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
