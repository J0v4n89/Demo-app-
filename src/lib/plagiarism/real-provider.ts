import { ApiError } from "@/lib/errors";
import type { PlagiarismProvider, NormalizedResult, PlagiarismDocument } from "./provider";
import { clampSimilarity } from "./provider";

// Stvarni eksterni provajder — Copyleaks adapter.
//
// NAPOMENA (blokirano dok se ne obezbede validni kredencijali):
// Ova klasa NE izmišlja API ugovor. Pre nego što postane funkcionalna,
// potrebno je potvrditi aktuelnu zvaničnu Copyleaks dokumentaciju
// (https://api.copyleaks.com) — autentifikaciju, formate fajlova, async/polling
// i strukturu rezultata — i dopuniti HTTP pozive ispod. Do tada, ako
// PLAGIARISM_MODE=real a ključevi nisu podešeni, metoda vraća jasnu grešku
// i NIKADA ne pada na mock rezultat.
export class RealProvider implements PlagiarismProvider {
  readonly name = "copyleaks";
  readonly mock = false;

  constructor(
    private readonly email: string,
    private readonly apiKey: string,
  ) {}

  private ensureConfigured() {
    if (!this.email || !this.apiKey) {
      throw new ApiError(
        503,
        "PROVIDER_NOT_CONFIGURED",
        "Stvarni provajder nije konfigurisan. Podesite COPYLEAKS_EMAIL i COPYLEAKS_API_KEY.",
      );
    }
  }

  private async request<T>(_path: string, _init?: RequestInit): Promise<T> {
    this.ensureConfigured();
    // TODO(kad bude kredencijala): implementirati stvarne HTTP pozive prema
    // potvrđenoj Copyleaks dokumentaciji (login → token, submit, getResult).
    throw new ApiError(
      503,
      "PROVIDER_UNAVAILABLE",
      "Stvarna provera nije dostupna: adapter čeka potvrdu API ugovora i validne kredencijale.",
    );
  }

  async submit(_document: PlagiarismDocument, _localScanId: string): Promise<NormalizedResult> {
    this.ensureConfigured();
    return this.request("submit");
  }

  async getResult(_externalScanId: string): Promise<NormalizedResult> {
    this.ensureConfigured();
    const raw = await this.request<{
      status: "COMPLETED" | "FAILED" | "PENDING";
      similarity?: number;
      sources?: { title?: string; url?: string; similarity?: number }[];
      errorMessage?: string;
    }>("result");

    return {
      status: raw.status,
      similarity: clampSimilarity(raw.similarity),
      sources: (raw.sources ?? []).map((s) => ({
        title: s.title ?? "Izvor",
        url: s.url,
        similarity: clampSimilarity(s.similarity) ?? undefined,
      })),
      errorMessage: raw.errorMessage,
    };
  }
}
