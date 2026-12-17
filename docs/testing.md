# Testiranje

## Automatizovano (Vitest)

`npm test` — 14 unit testova:

- `tests/unit/time.test.ts` — izvođenje statusa predaje (WAITING/MISSED/SUBMITTED/GRADED),
  rok u tačnoj tački vremena, format datuma, parsiranje ISO.
- `tests/unit/plagiarism.test.ts` — determinizam `MockProvider`, PENDING→COMPLETED/FAILED,
  opseg sličnosti 0–100, `clampSimilarity`.

**Status:** 14/14 prolazi (`Duration ~0.5s`).

## Nije automatizovano (ručni koraci / okruženje)

Integracioni testovi protiv izolovane MySQL test baze i E2E (Playwright) nisu izvršeni
u ovom okruženju. Ispod je checklista scenarija iz specifikacije (T01–T25) koja se
proverava ručno (svaki šalje direktan API zahtev sa validnom sesijom odgovarajuće uloge):

| ID | Scenario | Očekivani ishod |
| --- | --- | --- |
| T01 | register sa role=ADMIN | 422/400, nema admina; normalan register → STUDENT |
| T02 | login/logout/reset | cookie; `me` 200; stari token 401; deaktivacija/reset opozivaju sesije |
| T03 | POST /api/courses pogrešnom ulogom | student/nastavnik 403; admin 201 |
| T04 | dodela predmeta STUDENT korisniku | 422/409 |
| T05 | upis i duplikat | admin upisuje; ponovljeni 409; student ne može sam |
| T06 | teacher A menja zadatak teacher B | 403, nula promena; vidi samo svoje |
| T07 | nastavnik kreira zadatak | upisani vide, neupisani ne |
| T08 | student upload za neupisan predmet | 403, nema fajla/predaje |
| T09 | upload u roku / na roku / posle | 201 / 409 / 409 |
| T10 | pogrešan format / >10 MiB | 415 / 413; lažna ekstenzija odbijena |
| T11 | jedna predaja | dupli POST 409; konkurentni → jedna predaja |
| T12 | roster predaja | vidi Jovana predatog, Marka nepredatog; ne vidi drugi predmet |
| T13 | student čita/zamenjuje/preuzima tuđe | GET/download 404, PATCH 403/404 |
| T14 | nastavnik ocenjuje/proverava tuđe | 403/404, nula promena i scan poziva |
| T15 | zamena pre roka | 200, isti id, novi storageKey, stari izveštaj+ fajl uklonjeni |
| T16 | zamena posle ocene/roka/PENDING | 409, original ostaje |
| T17 | ocena 4/11/8.5 | 422; 9+komentar → student vidi |
| T18 | produženje roka | vidljivo studentu, ponovo omogućava predaju; skraćenje odbijeno |
| T19 | brisanje zadatka/predmeta sa radovima | 409 |
| T20 | reassign nastavnika / uklanjanje upisa | stari gubi pristup, novi dobija; 409 sa predajom |
| T21 | provera plagijarizma | mock PENDING→COMPLETED; FAILED→retry; dupli 409 |
| T22 | PDF izveštaj | ovlašćeni preuzimaju; mock označen; tuđi nije dostupan |
| T23 | provider nije konfigurisan/down | jasna greška; ocenjivanje i dalje radi |
| T24 | admin ocenjivanje/preuzimanje | 403/404 |
| T25 | frontend stanje i responsive | forme imaju error/loading/success; 7 stranica radi |

> Napomena: scenariji T15/T16/T21/T22 su delom pokriveni unit testovima mock providera i
> statusne logike, ali puni API/DB testovi zahtevaju izolovanu test bazu.
