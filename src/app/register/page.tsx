"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, errorMessage, ApiClientError } from "@/lib/api-client";
import { useMe } from "@/lib/use-me";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading: meLoading } = useMe();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "", confirmPassword: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  function set(field: keyof typeof form, value: string) {
    setForm((s) => ({ ...s, [field]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setFields({});
    try {
      await apiPost("/api/auth/register", form);
      setDone(true);
    } catch (e) {
      if (e instanceof ApiClientError) {
        setErr(e.message);
        setFields(e.fields ?? {});
      } else {
        setErr(errorMessage(e));
      }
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
          <h1 className="page-title">Registracija</h1>
          <p className="page-subtitle">Kreiraj studentski nalog</p>

          {done ? (
            <div className="mt-4 space-y-3">
              <Alert kind="success">Nalog je kreiran.</Alert>
              <p className="text-sm text-ink-muted">
                Prijavi se svojim podacima. Da bi video zadatke, administrator treba da te upiše na predmet.
              </p>
              <Button variant="primary" onClick={() => router.push("/login")}>
                Idi na prijavu
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-4 space-y-3">
              {err && <Alert kind="error">{err}</Alert>}
              <div className="grid grid-cols-2 gap-3">
                <Input label="Ime" name="firstName" value={form.firstName} error={fields.firstName} onChange={(e) => set("firstName", e.target.value)} />
                <Input label="Prezime" name="lastName" value={form.lastName} error={fields.lastName} onChange={(e) => set("lastName", e.target.value)} />
              </div>
              <Input label="E-mail" name="email" type="email" value={form.email} error={fields.email} onChange={(e) => set("email", e.target.value)} />
              <Input label="Lozinka" name="password" type="password" value={form.password} error={fields.password} onChange={(e) => set("password", e.target.value)} />
              <Input
                label="Potvrda lozinke"
                name="confirmPassword"
                type="password"
                value={form.confirmPassword}
                error={fields.confirmPassword}
                onChange={(e) => set("confirmPassword", e.target.value)}
              />
              <Button type="submit" variant="primary" loading={busy} className="w-full">
                Registruj se
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
