import type { PlagiarismProvider, NormalizedResult, PlagiarismDocument } from "./provider";

// Deterministički mock provider za lokalni demo. Jasno označen kao DEMO u UI i PDF-u.
// Simulira async tok: submit vraća PENDING, getResult vraća COMPLETED (ili FAILED
// za fajlove čije ime sadrži "fail"). Ne kontaktira nikakav eksterni servis.
export class MockProvider implements PlagiarismProvider {
  readonly name = "mock";
  readonly mock = true;

  private similarityFor(fileName: string): number {
    let h = 0;
    for (let i = 0; i < fileName.length; i++) h = (h * 31 + fileName.charCodeAt(i)) >>> 0;
    return (h % 26) + 5; // 5–30 %, stabilno po nazivu fajla
  }

  async submit(_document: PlagiarismDocument, localScanId: string): Promise<NormalizedResult> {
    // Simulira prihvatanje skeniranja i vraća PENDING.
    return { status: "PENDING", externalScanId: `mock-${localScanId}` };
  }

  async getResult(externalScanId: string): Promise<NormalizedResult> {
    if (externalScanId.includes("fail")) {
      return {
        status: "FAILED",
        errorMessage: "Simulirana greška provajdera (DEMO).",
      };
    }
    const seed = externalScanId.replace(/[^a-z0-9]/gi, "");
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    const similarity = (h % 26) + 5;
    return {
      status: "COMPLETED",
      similarity,
      sources: [
        { title: "Demo izvor 1 — primer dokumenta", url: "https://example.test/source-1", similarity: Math.max(1, similarity - 10) },
        { title: "Demo izvor 2 — primer dokumenta", url: "https://example.test/source-2", similarity: Math.max(1, similarity - 18) },
      ],
    };
  }
}
