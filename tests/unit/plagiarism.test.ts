import { describe, it, expect } from "vitest";
import { MockProvider } from "@/lib/plagiarism/mock-provider";
import { clampSimilarity } from "@/lib/plagiarism";

describe("MockProvider", () => {
  const provider = new MockProvider();
  const doc = { buffer: Buffer.from("x"), fileName: "rad.pdf", mimeType: "application/pdf" };

  it("je jasno označen kao mock", () => {
    expect(provider.mock).toBe(true);
    expect(provider.name).toBe("mock");
  });

  it("submit vraća PENDING sa externalScanId", async () => {
    const r = await provider.submit(doc, "scan-1");
    expect(r.status).toBe("PENDING");
    expect(r.externalScanId).toContain("scan-1");
  });

  it("getResult vraća COMPLETED sa sličnošću 0–100 i izvorima", async () => {
    const r = await provider.getResult("mock-scan-1");
    expect(r.status).toBe("COMPLETED");
    expect(r.similarity).toBeGreaterThanOrEqual(0);
    expect(r.similarity).toBeLessThanOrEqual(100);
    expect(r.sources?.length).toBeGreaterThan(0);
  });

  it("je deterministički (isti ulaz → isti rezultat)", async () => {
    const a = await provider.getResult("mock-scan-42");
    const b = await provider.getResult("mock-scan-42");
    expect(a.similarity).toBe(b.similarity);
  });

  it("simulira FAILED za id koji sadrži 'fail'", async () => {
    const r = await provider.getResult("mock-fail");
    expect(r.status).toBe("FAILED");
  });
});

describe("clampSimilarity", () => {
  it("ograničava vrednosti na 0–100 i null ostavlja null", () => {
    expect(clampSimilarity(-5)).toBe(0);
    expect(clampSimilarity(150)).toBe(100);
    expect(clampSimilarity(null)).toBeNull();
  });
});
