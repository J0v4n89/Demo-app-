import type { ReportSourceDTO } from "@/types";

export interface PlagiarismDocument {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

export interface NormalizedResult {
  status: "PENDING" | "COMPLETED" | "FAILED";
  externalScanId?: string;
  similarity?: number | null;
  sources?: ReportSourceDTO[];
  errorMessage?: string;
}

// Interfejs koji svaki provider mora implementirati.
export interface PlagiarismProvider {
  readonly name: string;
  readonly mock: boolean;
  submit(document: PlagiarismDocument, localScanId: string): Promise<NormalizedResult>;
  getResult(externalScanId: string): Promise<NormalizedResult>;
}

export function clampSimilarity(value: number | null | undefined): number | null {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  return Math.min(100, Math.max(0, value));
}
