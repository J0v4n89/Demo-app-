"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CourseDTO, TeacherRosterDTO, UserDTO } from "@/types";
import { apiGet, apiPost, apiPatch, apiDelete, errorMessage } from "@/lib/api-client";
import { useMe } from "@/lib/use-me";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatCard } from "@/components/ui/StatCard";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

type Tab = "users" | "courses";

export function AdminPanel() {
  const router = useRouter();
  const { user, loading: meLoading } = useMe();

  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [teachers, setTeachers] = useState<TeacherRosterDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [u, c, t] = await Promise.all([
        apiGet<UserDTO[]>("/api/users"),
        apiGet<CourseDTO[]>("/api/courses"),
        apiGet<TeacherRosterDTO[]>("/api/users/teachers"),
      ]);
      setUsers(u);
      setCourses(c);
      setTeachers(t);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (meLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "ADMIN") {
      router.replace("/" + user.role.toLowerCase());
      return;
    }
    load();
  }, [meLoading, user, router, load]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === "true" && !u.isActive) return false;
      if (statusFilter === "false" && u.isActive) return false;
      if (search) {
        const q = search.toLowerCase();
        const full = `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, search]);

  const stats = useMemo(() => {
    const activeStudents = users.filter((u) => u.role === "STUDENT" && u.isActive).length;
    const activeTeachers = users.filter((u) => u.role === "TEACHER" && u.isActive).length;
    return { activeStudents, activeTeachers, courses: courses.length };
  }, [users, courses]);

  if (meLoading) {
    return <FullLoader />;
  }

  return (
    <div className="min-h-screen">
      <Navbar user={user} />
      <main className="mx-auto max-w-[1200px] px-4 py-6">
        <h1 className="page-title">Administratorski panel</h1>
        <p className="page-subtitle">Upravljanje korisnicima i predmetima</p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Aktivni studenti" value={stats.activeStudents} />
          <StatCard label="Aktivni nastavnici" value={stats.activeTeachers} />
          <StatCard label="Predmeti" value={stats.courses} />
        </div>

        {error && (
          <div className="mt-4">
            <Alert kind="error">{error}</Alert>
          </div>
        )}

        <div className="tabs mt-6">
          <button className={`tab ${tab === "users" ? "tab-active" : ""}`} onClick={() => setTab("users")}>
            Korisnici
          </button>
          <button className={`tab ${tab === "courses" ? "tab-active" : ""}`} onClick={() => setTab("courses")}>
            Predmeti
          </button>
        </div>

        {tab === "users" ? (
          <UsersTab
            users={filteredUsers}
            allUsers={users}
            loading={loading}
            roleFilter={roleFilter}
            statusFilter={statusFilter}
            search={search}
            onRoleFilter={setRoleFilter}
            onStatusFilter={setStatusFilter}
            onSearch={setSearch}
            onChanged={load}
          />
        ) : (
          <CoursesTab
            courses={courses}
            teachers={teachers}
            students={users.filter((u) => u.role === "STUDENT" && u.isActive)}
            loading={loading}
            onChanged={load}
          />
        )}
      </main>
    </div>
  );
}

function FullLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner size="lg" />
    </div>
  );
}

// ---------- Korisnici ----------

function UsersTab(props: {
  users: UserDTO[];
  allUsers: UserDTO[];
  loading: boolean;
  roleFilter: string;
  statusFilter: string;
  search: string;
  onRoleFilter: (v: string) => void;
  onStatusFilter: (v: string) => void;
  onSearch: (v: string) => void;
  onChanged: () => void;
}) {
  const [modal, setModal] = useState<"create" | { edit: UserDTO } | { toggle: UserDTO } | null>(null);

  const columns: Column<UserDTO>[] = [
    { key: "name", header: "Ime i prezime", render: (r) => `${r.firstName} ${r.lastName}` },
    { key: "email", header: "E-mail" },
    { key: "role", header: "Uloga" },
    {
      key: "isActive",
      header: "Aktivan",
      render: (r) => (r.isActive ? "Da" : "Ne"),
    },
    {
      key: "actions",
      header: "Akcije",
      render: (r) => (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setModal({ edit: r })}>
            Izmeni
          </Button>
          <Button
            variant={r.isActive ? "danger" : "secondary"}
            onClick={() => setModal({ toggle: r })}
          >
            {r.isActive ? "Deaktiviraj" : "Aktiviraj"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Input label="Pretraga" placeholder="Ime ili e-mail" value={props.search} onChange={(e) => props.onSearch(e.target.value)} />
        <Select
          label="Uloga"
          value={props.roleFilter}
          onChange={(e) => props.onRoleFilter(e.target.value)}
          options={[
            { value: "", label: "Sve uloge" },
            { value: "ADMIN", label: "ADMIN" },
            { value: "TEACHER", label: "TEACHER" },
            { value: "STUDENT", label: "STUDENT" },
          ]}
        />
        <Select
          label="Status"
          value={props.statusFilter}
          onChange={(e) => props.onStatusFilter(e.target.value)}
          options={[
            { value: "", label: "Svi" },
            { value: "true", label: "Aktivan" },
            { value: "false", label: "Neaktivan" },
          ]}
        />
        <Button variant="primary" onClick={() => setModal("create")}>
          Novi korisnik
        </Button>
      </div>

      <div className="card">
        <DataTable
          columns={columns}
          rows={props.users}
          loading={props.loading}
          emptyMessage="Nema korisnika koji odgovaraju filteru."
        />
      </div>

      {modal === "create" && (
        <UserFormModal
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            props.onChanged();
          }}
        />
      )}
      {modal && typeof modal === "object" && "edit" in modal && (
        <UserFormModal
          editing={modal.edit}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            props.onChanged();
          }}
        />
      )}
      {modal && typeof modal === "object" && "toggle" in modal && (
        <ConfirmModal
          title={modal.toggle.isActive ? "Deaktiviraj korisnika" : "Aktiviraj korisnika"}
          message={`Da li ste sigurni da želite da ${modal.toggle.isActive ? "deaktivirate" : "aktivirate"} korisnika ${modal.toggle.firstName} ${modal.toggle.lastName}?`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            await apiPatch(`/api/users/${modal.toggle.id}`, { isActive: !modal.toggle.isActive });
            setModal(null);
            props.onChanged();
          }}
        />
      )}
    </div>
  );
}

function UserFormModal({
  editing,
  onClose,
  onSaved,
}: {
  editing?: UserDTO;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [firstName, setFirstName] = useState(editing?.firstName ?? "");
  const [lastName, setLastName] = useState(editing?.lastName ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("STUDENT");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setBusy(true);
    setErr("");
    try {
      if (editing) {
        const body: Record<string, unknown> = { firstName, lastName, email };
        if (password) body.password = password;
        await apiPatch(`/api/users/${editing.id}`, body);
      } else {
        await apiPost("/api/users", { firstName, lastName, email, password, role });
      }
      onSaved();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={editing ? "Izmeni korisnika" : "Novi korisnik"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button loading={busy} onClick={submit}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert kind="error">{err}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Input label="Ime" name="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Input label="Prezime" name="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <Input label="E-mail" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input
          label={editing ? "Nova lozinka (opciono)" : "Lozinka"}
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {!editing && (
          <Select
            label="Uloga"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: "TEACHER", label: "TEACHER" },
              { value: "STUDENT", label: "STUDENT" },
            ]}
          />
        )}
      </div>
    </Modal>
  );
}

// ---------- Predmeti ----------

function CoursesTab(props: {
  courses: CourseDTO[];
  teachers: TeacherRosterDTO[];
  students: UserDTO[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [modal, setModal] = useState<"create" | { edit: CourseDTO } | { students: CourseDTO } | { del: CourseDTO } | null>(null);

  const columns: Column<CourseDTO>[] = [
    { key: "name", header: "Naziv predmeta" },
    {
      key: "teacher",
      header: "Nastavnik",
      render: (r) => `${r.teacher.firstName} ${r.teacher.lastName}`,
    },
    { key: "enrolledCount", header: "Broj upisanih" },
    { key: "assignmentCount", header: "Broj zadataka" },
    {
      key: "actions",
      header: "Akcije",
      render: (r) => (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setModal({ edit: r })}>
            Izmeni
          </Button>
          <Button variant="secondary" onClick={() => setModal({ students: r })}>
            Studenti
          </Button>
          <Button variant="danger" onClick={() => setModal({ del: r })}>
            Obriši
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" onClick={() => setModal("create")}>
          Novi predmet
        </Button>
      </div>
      <div className="card">
        <DataTable columns={columns} rows={props.courses} loading={props.loading} emptyMessage="Nema predmeta." />
      </div>

      {modal === "create" && (
        <CourseFormModal
          teachers={props.teachers}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            props.onChanged();
          }}
        />
      )}
      {modal && typeof modal === "object" && "edit" in modal && (
        <CourseFormModal
          teachers={props.teachers}
          editing={modal.edit}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            props.onChanged();
          }}
        />
      )}
      {modal && typeof modal === "object" && "students" in modal && (
        <EnrollModal
          course={modal.students}
          students={props.students}
          onClose={() => setModal(null)}
          onChanged={props.onChanged}
        />
      )}
      {modal && typeof modal === "object" && "del" in modal && (
        <ConfirmModal
          title="Obriši predmet"
          message={`Da li ste sigurni da želite da obrišete predmet „${modal.del.name}“?`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            await apiDelete(`/api/courses/${modal.del.id}`);
            setModal(null);
            props.onChanged();
          }}
        />
      )}
    </div>
  );
}

function CourseFormModal({
  teachers,
  editing,
  onClose,
  onSaved,
}: {
  teachers: TeacherRosterDTO[];
  editing?: CourseDTO;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [teacherId, setTeacherId] = useState<string>(String(editing?.teacher?.id ?? ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setBusy(true);
    setErr("");
    try {
      const body = { name, teacherId: Number(teacherId) };
      if (editing) await apiPatch(`/api/courses/${editing.id}`, body);
      else await apiPost("/api/courses", body);
      onSaved();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={editing ? "Izmeni predmet" : "Novi predmet"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button loading={busy} onClick={submit}>
            Sačuvaj
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert kind="error">{err}</Alert>}
        <Input label="Naziv predmeta" name="name" value={name} onChange={(e) => setName(e.target.value)} />
        <Select
          label="Odgovorni nastavnik"
          name="teacherId"
          value={teacherId}
          onChange={(e) => setTeacherId(e.target.value)}
          placeholder="Izaberite nastavnika"
          options={teachers.map((t) => ({ value: t.id, label: `${t.firstName} ${t.lastName}` }))}
        />
      </div>
    </Modal>
  );
}

function EnrollModal({
  course,
  students,
  onClose,
  onChanged,
}: {
  course: CourseDTO;
  students: UserDTO[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [enrolled, setEnrolled] = useState<{ id: number; firstName: string; lastName: string; email: string }[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiGet<{ id: number; firstName: string; lastName: string; email: string }[]>(`/api/courses/${course.id}/enrollments`)
      .then(setEnrolled)
      .catch((e) => setErr(errorMessage(e)));
  }, [course.id]);

  const enrolledIds = useMemo(() => new Set(enrolled.map((s) => s.id)), [enrolled]);
  const available = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => !enrolledIds.has(s.id) && `${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(q));
  }, [students, enrolledIds, search]);

  async function enroll(id: number) {
    setErr("");
    try {
      await apiPost(`/api/courses/${course.id}/enrollments`, { studentId: id });
      await refresh();
      onChanged();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function remove(id: number) {
    setErr("");
    try {
      await apiDelete(`/api/courses/${course.id}/enrollments/${id}`);
      await refresh();
      onChanged();
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function refresh() {
    const data = await apiGet<{ id: number; firstName: string; lastName: string; email: string }[]>(`/api/courses/${course.id}/enrollments`);
    setEnrolled(data);
  }

  return (
    <Modal title={`Studenti — ${course.name}`} onClose={onClose}>
      <div className="space-y-4">
        {err && <Alert kind="error">{err}</Alert>}
        <div>
          <h3 className="mb-2 text-sm font-medium text-ink">Upisani ({enrolled.length})</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {enrolled.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">Nema upisanih studenata.</li>}
            {enrolled.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{s.firstName} {s.lastName} <span className="text-ink-muted">({s.email})</span></span>
                <Button variant="danger" onClick={() => remove(s.id)}>
                  Ukloni
                </Button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium text-ink">Upis studenata</h3>
          <Input label="Pretraga studenata" placeholder="Ime ili e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
          <ul className="mt-2 max-h-48 divide-y divide-line overflow-y-auto rounded-lg border border-line">
            {available.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">Nema dostupnih studenata.</li>}
            {available.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{s.firstName} {s.lastName} <span className="text-ink-muted">({s.email})</span></span>
                <Button variant="secondary" disabled={busy} onClick={() => enroll(s.id)}>
                  Upis
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}

function ConfirmModal({
  title,
  message,
  onClose,
  onConfirm,
}: {
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              setErr("");
              try {
                await onConfirm();
              } catch (e) {
                setErr(errorMessage(e));
                setBusy(false);
              }
            }}
          >
            Potvrdi
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert kind="error">{err}</Alert>}
        <p className="text-ink">{message}</p>
      </div>
    </Modal>
  );
}
