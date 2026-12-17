import { describe, it, expect } from "vitest";
import { deriveSubmissionStatus, formatDeadlineBelgrade, parseDateOrNull } from "@/lib/time";

describe("deriveSubmissionStatus", () => {
  const future = new Date(Date.now() + 60_000);
  const past = new Date(Date.now() - 60_000);
  const now = new Date();

  it("nema predaje + rok u budućnosti → WAITING", () => {
    expect(deriveSubmissionStatus(false, false, future, now)).toBe("WAITING");
  });

  it("nema predaje + rok prošao → MISSED", () => {
    expect(deriveSubmissionStatus(false, false, past, now)).toBe("MISSED");
  });

  it("predaja bez ocene → SUBMITTED", () => {
    expect(deriveSubmissionStatus(true, false, future, now)).toBe("SUBMITTED");
  });

  it("predaja sa ocenom → GRADED", () => {
    expect(deriveSubmissionStatus(true, true, future, now)).toBe("GRADED");
  });

  it("na samom roku predaja je zatvorena (now >= deadline)", () => {
    const equal = new Date(now.getTime());
    expect(deriveSubmissionStatus(false, false, equal, now)).toBe("MISSED");
  });
});

describe("formatDeadlineBelgrade", () => {
  it("vraća ne-prazan string sa datumom i vremenom", () => {
    const out = formatDeadlineBelgrade("2026-12-20T14:30:00.000Z");
    expect(out).toMatch(/\d{2}\.\d{2}\.\d{4}/);
  });
});

describe("parseDateOrNull", () => {
  it("parsira validan ISO", () => {
    expect(parseDateOrNull("2026-12-20T14:30:00.000Z")).toBeInstanceOf(Date);
  });
  it("vraća null za nevalidan unos", () => {
    expect(parseDateOrNull("nije-datum")).toBeNull();
  });
});
