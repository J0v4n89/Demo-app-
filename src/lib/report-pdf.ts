import { jsPDF } from "jspdf";
import type { ReportDTO } from "@/types";
import { formatDeadlineBelgrade } from "@/lib/time";

// Generiše PDF izveštaj o proveri sličnosti klijentski, iz autorizovanog ReportDTO.
// Font DejaVu Sans (Bitstream Vera licenca) podržava srpsku latinicu (č, ć, ž, š, đ).

let fontBase64: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function getFontBase64(): Promise<string> {
  if (fontBase64) return fontBase64;
  const res = await fetch("/fonts/DejaVuSans.ttf");
  const buf = await res.arrayBuffer();
  fontBase64 = arrayBufferToBase64(buf);
  return fontBase64;
}

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return formatDeadlineBelgrade(iso);
}

function addWrapped(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  for (const line of lines) {
    if (y > 800) {
      doc.addPage();
      y = 50;
    }
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

export async function generateReportPdf(report: ReportDTO): Promise<void> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const b64 = await getFontBase64();
  doc.addFileToVFS("DejaVuSans.ttf", b64);
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.setFont("DejaVu", "normal");

  const margin = 48;
  const width = doc.internal.pageSize.getWidth();
  const maxWidth = width - margin * 2;
  let y = 60;

  doc.setFontSize(18);
  doc.setTextColor(37, 78, 145);
  y = addWrapped(doc, "Izveštaj o proveri sličnosti", margin, y, maxWidth, 22);
  doc.setTextColor(23, 36, 60);

  doc.setFontSize(11);
  doc.text("AcademicHub", margin, y);
  if (report.mock) {
    doc.setTextColor(181, 9, 9);
    doc.text("DEMO — simulirani rezultat", width - margin, y, { align: "right" });
    doc.setTextColor(23, 36, 60);
  }
  y += 20;

  const rows: Array<[string, string]> = [
    ["Student", `${report.student.firstName} ${report.student.lastName}`],
    ["Predmet", report.assignment.course.name],
    ["Zadatak", report.assignment.title],
    ["Dokument", report.document.fileName],
    ["Datum predaje", fmt(report.document.submittedAt)],
    ["Datum provere", fmt(report.checkedAt)],
    ["Odgovorni nastavnik", `${report.teacher.firstName} ${report.teacher.lastName}`],
    ["Provajder", report.provider],
    ["Rezultat sličnosti", report.similarity === null ? "nije dostupno" : `${report.similarity}%`],
  ];

  for (const [label, value] of rows) {
    if (y > 800) {
      doc.addPage();
      y = 50;
    }
    doc.setFontSize(10);
    doc.setTextColor(82, 96, 120);
    doc.text(label, margin, y);
    doc.setTextColor(23, 36, 60);
    doc.setFontSize(10);
    doc.text(value, margin + 140, y);
    y += 18;
  }

  y += 14;
  doc.setFontSize(12);
  doc.setTextColor(23, 36, 60);
  y = addWrapped(doc, "Podudarni izvori", margin, y, maxWidth, 18);
  y += 6;

  if (report.sources.length === 0) {
    doc.setFontSize(10);
    doc.setTextColor(82, 96, 120);
    y = addWrapped(doc, "Provajder nije vratio detalje izvora.", margin, y, maxWidth, 14);
  } else {
    report.sources.forEach((s, i) => {
      if (y > 800) {
        doc.addPage();
        y = 50;
      }
      doc.setFontSize(10);
      doc.setTextColor(23, 36, 60);
      const sim = s.similarity !== undefined ? ` (${s.similarity}%)` : "";
      y = addWrapped(doc, `${i + 1}. ${s.title}${sim}`, margin, y, maxWidth, 14);
      if (s.url) {
        doc.setTextColor(37, 78, 145);
        y = addWrapped(doc, s.url, margin, y, maxWidth, 13);
      }
      doc.setTextColor(23, 36, 60);
      y += 4;
    });
  }

  y += 20;
  doc.setFontSize(9);
  doc.setTextColor(82, 96, 120);
  addWrapped(
    doc,
    "Napomena: Procenat sličnosti sam po sebi ne dokazuje plagijarizam. Odluku o oceni donosi nastavnik.",
    margin,
    y,
    maxWidth,
    12,
  );

  doc.save(`plagiarism-report-${report.submissionId}.pdf`);
}
