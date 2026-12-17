# REST API

Base `/api`. Svi poslovni odgovori i greške su JSON. Upload koristi `multipart/form-data`,
ali i odgovor je JSON.

Envelope uspeha: `{ "success": true, "data": ... }` (lista je niz; prazan uspeh je `null`).
Greška: `{ "success": false, "error": { "code", "message", "fields"? } }`.

HTTP statusi: 200 uspeh, 201 nastanak, 202 pokrenuta async provera, 400 neispravan unos,
401 nema sesije, 403 nedovoljna uloga, 404 nepostojeće/nedostupno, 409 konflikt, 413 prevelik
upload, 415 pogrešan format, 422 validacija, 429 rate limit, 502/503 eksterni servis, 500 greška.

## Autentifikacija i korisnici

| Metoda | Putanja | Pristup | Opis |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | javno | `{firstName,lastName,email,password,confirmPassword}` → 201 UserDTO |
| POST | `/api/auth/login` | javno | `{email,password}` → 200 UserDTO + kolačić |
| POST | `/api/auth/logout` | sesija | bez tela → 200 null (opoziva sesiju) |
| GET | `/api/auth/me` | prijavljeni | 200 UserDTO (ili `data:null`) |
| GET | `/api/users` | ADMIN | `?role&isActive&q` → lista UserDTO |
| POST | `/api/users` | ADMIN | `{firstName,lastName,email,password,role(STUDENT|TEACHER)}` → 201 |
| PATCH | `/api/users/:id` | ADMIN | `{firstName?,lastName?,email?,isActive?,password?}` → 200 |
| GET | `/api/users/teachers` | prijavljeni | roster aktivnih nastavnika |

## Predmeti i upisi

| Metoda | Putanja | Pristup | Opis |
| --- | --- | --- | --- |
| GET | `/api/courses` | ADMIN svi / TEACHER dodeljeni / STUDENT upisani | lista CourseDTO |
| POST | `/api/courses` | ADMIN | `{name,teacherId}` → 201 |
| PATCH | `/api/courses/:id` | ADMIN | `{name?,teacherId?}` → 200 |
| DELETE | `/api/courses/:id` | ADMIN | samo bez zadataka → 200 null |
| GET | `/api/courses/:id/enrollments` | ADMIN ili nastavnik predmeta | lista upisanih |
| POST | `/api/courses/:id/enrollments` | ADMIN | `{studentId}` → 201 (duplikat 409) |
| DELETE | `/api/courses/:id/enrollments/:studentId` | ADMIN | samo bez predaja → 200 null |

## Zadaci

| Metoda | Putanja | Pristup | Opis |
| --- | --- | --- | --- |
| GET | `/api/assignments` | TEACHER/STUDENT | `?courseId&q` → lista AssignmentDTO + `meta.serverNow` |
| POST | `/api/assignments` | TEACHER | `{courseId,title,description,deadline}` → 201 |
| PATCH | `/api/assignments/:id` | TEACHER predmeta | `{title?,description?,deadline?}` → 200 (pravila 3.1) |
| DELETE | `/api/assignments/:id` | TEACHER predmeta | samo bez predaja → 200 null |
| GET | `/api/assignments/:id/submissions` | TEACHER predmeta | lista RosterSubmissionDTO + `meta.serverNow` |

## Radovi i ocene

| Metoda | Putanja | Pristup | Opis |
| --- | --- | --- | --- |
| GET | `/api/submissions` | TEACHER svoji / STUDENT svoje | `?courseId&assignmentId` → lista SubmissionDTO |
| POST | `/api/submissions` | STUDENT | `multipart: assignmentId, file` → 201 SubmissionDTO |
| GET | `/api/submissions/:id` | autor ili nastavnik predmeta | 200 SubmissionDTO |
| PATCH | `/api/submissions/:id` | STUDENT autor | `multipart: file` → zamena, 200 |
| PATCH | `/api/submissions/:id/grade` | TEACHER predmeta | `{grade:5..10, feedback?}` → 200 |

## Plagijarizam

| Metoda | Putanja | Pristup | Opis |
| --- | --- | --- | --- |
| POST | `/api/submissions/:id/plagiarism` | TEACHER predmeta | bez tela ili `{force:true}` → 202 PENDING / 200 COMPLETED / 409 PENDING |
| GET | `/api/submissions/:id/plagiarism` | autor ili nastavnik | 200 ReportDTO ili `null` |
| POST | `/api/submissions/:id/plagiarism/refresh` | TEACHER predmeta | osveži PENDING status → 200 ReportDTO |

## Binarni download

| Metoda | Putanja | Pristup | Opis |
| --- | --- | --- | --- |
| GET | `/files/submissions/:id` | autor ili nastavnik predmeta | binarni odgovor (Content-Disposition attachment) |

> Napomena: ruta je izvan `/api` namerno — `/api` uvek vraća JSON, a download je binarni.
