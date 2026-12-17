# Arhitektura

## Komponente

```
┌──────────┐   HTTP REST JSON /api   ┌──────────────────────────────┐
│ Browser  │ ───────────────────────► │ Next.js Route Handlers       │
│ (React   │                          │   (src/app/api/**/route.ts)  │
│  paneli) │ ◄─────────────────────── │   (src/app/files/**/route.ts)│
└──────────┘   JSON + binarni fajl    └──────────┬───────────────────┘
                                                 │ delegiraju
                                                 ▼
                                        ┌───────────────┐
                                        │ Controllers    │  (src/controllers)
                                        └───────┬───────┘
                                                │ pozivaju
                                                ▼
                                        ┌───────────────┐
                                        │ Services       │  (src/services)
                                        │ + permissions  │  (src/lib/permissions.ts)
                                        └───┬───────┬───┘
                                            │       │
                              ┌─────────────┘       └──────────────┐
                              ▼                                    ▼
                     ┌───────────────┐                    ┌─────────────────┐
                     │ Prisma ORM    │                    │ Storage          │
                     │               │                    │ (storage/uploads)│
                     └───────┬───────┘                    └─────────────────┘
                             ▼
                     ┌───────────────┐                    ┌─────────────────┐
                     │ MySQL 8       │                    │ Plagiarism      │
                     └───────────────┘                    │ provider (server)│
                                                          └─────────────────┘
```

## Tok zahteva

1. **Route handler** izlaže HTTP metode i delegira kontroleru; svi odgovori idu kroz
   `successResponse`/`errorResponse` (konzistentan JSON envelope).
2. **Kontroler** čita path/query/JSON/FormData, učitava sesiju (`getCurrentUser`),
   proverava ulogu i poziva servis, vraća status/DTO.
3. **Servis** implementira poslovna pravila, transakcije, filtriranje po sesiji i pozive
   storage/provajdera. Nikad ne vraća `passwordHash`, `storageKey`, privatne putanje niti token.
4. **Prisma** pristupa MySQL-u isključivo kroz servisni sloj (typed `select`).

## Tehnologije i obrazloženje

| Izbor | Razlog |
| ----- | ------ |
| Next.js (App Router) | frontend i backend u jednom repo-u; REST API preko Route Handlers |
| TypeScript strict | sigurnost tipova, DTO ugovori |
| Tailwind CSS | brz, konzistentan UI sistem |
| MySQL 8 + Prisma | relacioni integritet (FK), verzionisane migracije |
| Zod | deklarativna validacija sa porukama po polju |
| bcryptjs | čisti JS (bez nativne kompilacije), cost 12 |
| jsPDF | PDF izveštaj klijentski iz autorizovanog DTO |
| Session (DB tabela) | stvarno opozivanje sesije pri odjavi/deaktivaciji |

## Bezbednost

- HttpOnly kolačić sesije, token ≥ 32 bajta, u bazi samo SHA-256 heš.
- Object-level autorizacija (`requireCourseTeacher`, `requireEnrollment`,
  `requireSubmissionAccess`, `requireSubmissionTeacher`) na svakom endpointu.
- Download dokumenta kroz zaseban binarni handler sa ponovnom proverom prava.
