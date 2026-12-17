# Korisnički zahtevi

## Svrha

AcademicHub je veb aplikacija za evidenciju studentskih radova: student predaje dokument,
nastavnik ga preuzima, proverava sličnost (plagijarizam), generiše PDF izveštaj i unosi
ocenu; administrator upravlja nalozima, predmetima i upisima.

## Ciljne grupe

- **Student** — vidi predmete na kojima je upisan, zadatke, predaje radove u roku, prati rezultat.
- **Nastavnik** — upravlja zadacima na svojim predmetima, pregleda predaje, proverava sličnost, ocenjuje.
- **Administrator** — upravlja korisničkim nalozima, predmetima, dodelom nastavnika i upisom studenata.

## Funkcionalni zahtevi

- Registracija (STUDENT), prijava, odjava, oporavak sesije preko `GET /api/auth/me`.
- Admin: CRUD korisnika (bez promene uloge), deaktivacija/aktivacija, kreiranje predmeta,
  dodela/izmena odgovornog nastavnika, upis/uklanjanje studenata, brisanje predmeta bez zadataka.
- Nastavnik: CRUD zadataka na svojim predmetima (rok se može samo produžiti; naziv/opis
  zaključani nakon prve predaje), pregled upisanih studenata, roster predaja, preuzimanje,
  pokretanje provere plagijarizma, PDF izveštaj, unos/izmena ocene 5–10 i komentara.
- Student: pregled zadataka (sa countdown-om), predaja PDF/DOCX ≤ 10 MiB u roku, zamena
  dokumenta pre ocenjivanja, preuzimanje sopstvenog dokumenta, pregled izveštaja i ocene.
- Sedam stranica: `/`, `/login`, `/register`, `/admin`, `/teacher`, `/student`, `/teacher/submissions/[id]`.

## Nefunkcionalni zahtevi

- UI na srpskom (latinica), kod i API na engleskom.
- Responsive (375 px mobilni do 1440 px desktop).
- Server je autoritativan za sva prava pristupa i poslovna pravila.
- Konzistentne JSON greške; validacija ulaza; bez N+1 upita za liste.
- Dokumenti u privatnom skladištu van `public/`; upload validiran po sadržaju.

## Permisije (matrica prava)

| Akcija | ADMIN | TEACHER | STUDENT |
| --- | :-: | :-: | :-: |
| Kreiranje/uređivanje korisnika | Da | Ne | Ne |
| Upravljanje predmetima i upisima | Da | Ne | Ne |
| Pregled predmeta | Svi | Samo dodeljeni | Samo upisani |
| Pregled upisanih studenata | Da | Svoj predmet | Ne |
| Pregled/kreiranje zadataka | Ne | Svoj predmet (CRUD) | Čitanje upisanih |
| Pregled predaja | Ne | Svoj predmet | Samo sopstvene |
| Upload/zamena dokumenta | Ne | Ne | Samo sopstvena |
| Preuzimanje dokumenta | Ne | Svoj predmet | Samo sopstveni |
| Pokretanje provere | Ne | Svoj predmet | Ne |
| Čitanje/PDF izveštaja | Ne | Svoj predmet | Samo sopstveni |
| Unos/izmena ocene | Ne | Svoj predmet | Ne |
| Čitanje ocene | Ne | Svoj predmet | Samo sopstvena |
