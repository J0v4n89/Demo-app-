"use client";

export function Alert({
  kind,
  children,
}: {
  kind: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  const cls =
    kind === "error"
      ? "bg-red-50 text-danger border-red-200"
      : kind === "success"
        ? "bg-green-50 text-success border-green-200"
        : "bg-blue-50 text-brand border-blue-200";
  return (
    <div className={`rounded-lg border px-4 py-3 text-sm ${cls}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
