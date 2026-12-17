import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AcademicHub",
  description: "Evidencija, provera i ocenjivanje studentskih radova",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sr">
      <body>{children}</body>
    </html>
  );
}
