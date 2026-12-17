# Karakteristični use case-ovi

## UC1 — Registracija i prijava

- **Akter**: student (javno)
- **Preduslov**: nema aktivne sesije
- **Osnovni tok**: korisnik unosi ime, prezime, e-mail, lozinku i potvrdu; sistem
  validira, hešira lozinku i kreira STUDENT nalog; preusmerava na prijavu. Pri prijavi
  sistem proverava lozinku i aktivnost, izdaje sesiju (HttpOnly kolačić).
- **Alternativa**: već postojeći e-mail → 409; neispravni kredencijali → generička greška.
- **Postuslov**: aktivan kolačić sesije, `GET /api/auth/me` vraća korisnika.

## UC2 — Admin kreira predmet i upisuje studenta

- **Akter**: ADMIN
- **Preduslov**: postoji aktivan TEACHER i aktivni STUDENT
- **Osnovni tok**: admin kreira predmet dodeljujući aktivnog nastavnika, zatim upisuje
  studenta na predmet.
- **Alternativa**: neaktivan/neodgovarajući korisnik → 422; dupli upis → 409.
- **Postuslov**: nastavnik vidi predmet, student vidi zadatke sa tog predmeta.

## UC3 — Nastavnik kreira zadatak

- **Akter**: TEACHER
- **Preduslov**: odgovoran je za predmet
- **Osnovni tok**: bira svoj predmet, unosi naziv, opis i budući rok (datum+vreme);
  sistem proverava nadležnost i budućnost roka, kreira zadatak.
- **Alternativa**: zadatak na tuđem predmetu → 403; rok u prošlosti → 422.
- **Postuslov**: svi upisani studenti vide zadatak pri sledećem dohvatanju.

## UC4 — Student vidi zadatke

- **Akter**: STUDENT
- **Preduslov**: upisan na bar jedan predmet
- **Osnovni tok**: `GET /api/assignments` vraća zadatke upisanih predmeta + sopstvenu
  predaju + izvedeni status i `serverNow`; UI prikazuje countdown po rokovima.
- **Postuslov**: status (Čeka predaju / Nije predato / Predato / Ocenjeno) i rok vidljivi.

## UC5 — Student predaje ili menja rad

- **Akter**: STUDENT
- **Preduslov**: upisan, rok nije istekao, nema predaje (za predaju) ili ocena je null (za zamenu)
- **Osnovni tok**: upload PDF/DOCX ≤ 10 MiB; sistem validira sadržaj, čuva fajl pod UUID
  ključem i kreira Submission. Zamena menja `storageKey`/`fileName`/`submittedAt`, briše
  stari izveštaj i tek nakon commit-a uklanja stari fajl.
- **Alternativa**: istekao rok/ocenjen rad/PENDING provera → 409; pogrešan format → 415;
  prevelik fajl → 413; greška ne ostavlja polovičan zapis.
- **Postuslov**: tačno jedna predaja po studentu i zadatku.

## UC6 — Nastavnik proverava sličnost, generiše izveštaj i ocenjuje

- **Akter**: TEACHER
- **Preduslov**: odgovoran za predmet, postoji predaja
- **Osnovni tok**: pokreće proveru (mock → PENDING → COMPLETED); gleda procenat i izvore;
  preuzima PDF izveštaj; unosi ocenu 5–10 i opciono komentar (`gradedById`/`gradedAt` iz sesije).
- **Alternativa**: provera već u toku → 409; FAILED → ponovni pokušaj; servis nedostupan → 502/503,
  ali ocenjivanje i dalje radi.
- **Postuslov**: izveštaj COMPLETED i ocena sačuvana, vidljiva studentu.

## UC7 — Student vidi rezultat

- **Akter**: STUDENT
- **Preduslov**: predao rad
- **Osnovni tok**: `GET /api/submissions` vraća sopstvenu predaju sa ocenom, komentarom i
  izveštajem; student pregleda rezultat, preuzima dokument ili PDF izveštaj (COMPLETED).
- **Alternativa**: ocena je null → „Još nije ocenjen“; PENDING → „Provera u toku“.
- **Postuslov**: student ne može zameniti ocenjeni rad niti videti tuđe podatke.

## Dijagrami sekvenci (sažeto)

1. **Kreiranje zadatka**: nastavnik → UI forma → `POST /assignments` → auth + nadležnost →
   Prisma create → 201; student → `GET /assignments` → Enrollment + Assignment + vlastita
   Submission → JSON → panel.
2. **Predaja rada**: student → multipart UI → `POST /submissions` → auth/upis/rok/validacija/unique →
   private storage + DB → 201; greška → JSON, bez neusaglašenog fajla.
3. **Provera**: nastavnik → `POST /plagiarism` → teacher access → PENDING u DB → provider →
   refresh → COMPLETED/FAILED → `GET /plagiarism` → prikaz + PDF.
4. **Ocenjivanje**: nastavnik → `PATCH /grade` → provera predmeta i opsega → DB → 200 DTO;
   student → `GET /submissions` → sopstvena ocena/komentar → panel.
