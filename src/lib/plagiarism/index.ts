import { getConfig } from "@/lib/config";
import type { PlagiarismProvider } from "./provider";
import { MockProvider } from "./mock-provider";
import { RealProvider } from "./real-provider";

export type { PlagiarismProvider, NormalizedResult } from "./provider";
export { clampSimilarity } from "./provider";

let cached: PlagiarismProvider | null = null;

export function getPlagiarismProvider(): PlagiarismProvider {
  if (cached) return cached;
  const cfg = getConfig();
  if (cfg.plagiarismMode === "real") {
    cached = new RealProvider(cfg.copyleaks.email, cfg.copyleaks.apiKey);
  } else {
    cached = new MockProvider();
  }
  return cached;
}
