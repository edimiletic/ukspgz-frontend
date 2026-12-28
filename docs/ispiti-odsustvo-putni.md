# Ispiti, odsustvo i putni nalozi

API baza je `environment.apiUrl` (`http://localhost:3000/api` u razvoju). Trajanje ispita, prolaz i sadržaj pitanja računa backend. Klijent prikazuje ono što stigne i drži lokalna pravila niže.

## Ispiti

Servis: `src/app/services/exam.service.ts`. Stranice: `/exams`, `/exams/take/:id`, `/exams/result/:id`, `/exams/review/:id`.

### Pokretanje

`POST /exams/generate` s praznim tijelom. `GET /exams/current` puni karticu aktivnog ispita na `/exams`. 404 znači da aktivnog ispita nema i nije greška. Istek se računa iz `expiresAt`, ne iz konstante u frontendu. Kad `expiresAt` prođe, crta se kartica za novi ispit.

Dok tekući ispit nije istekao, „Pokreni ispit” se ne crta, ni kad je `isCompleted`. Gumb je „Nastavi ispit” i čeka 1 s pa otvara `/exams/take/:id`. Završen ispit taj gumb gasi i piše „Ispit završen”. Novi ispit s te kartice nije moguć dok `expiresAt` ne prođe. „Pokušaj ponovo” na rezultatu i dalje zove `POST /exams/generate` i ne gleda taj rok. Vidi [Rezultat](#rezultat).

Prazna kartica (nema ispita ili je istekao) u predlošku fiksno piše 25 pitanja, prolaz 20/25 i 1 sat. To nije `passingScore` ni `expiresAt`.

Pitanja su da/ne. Broj pitanja i `passingScore` dolaze na objektu ispita. Prikaz „/25” na tablici pokušaja je fiksni nazivnik u predlošku; kartica aktivnog ispita koristi `questions.length`, a 25 samo ako je duljina 0. Prolaz na toj kartici je `passingScore`.

Stranica rješavanja zove `GET /exams/:id` (`getExamById`), ne `GET /exams/current`. Odgovor mora imati isti `_id` kao ruta. Inače, ili ako poziv padne bez `error.error`: „Ispit nije pronađen ili je istekao.”

### Tijek rješavanja

- Preostalo vrijeme se jednom izračuna kao `Math.floor((expiresAt - sada) / 1000)`. `startTimer` taj broj smanjuje za 1 svake sekunde i `expiresAt` više ne čita. Ako preglednik odgodi interval, sat kasni i ispit može trajati dulje od `expiresAt`. Vidljivi sat je `aria-hidden`. Klasa je `timer-critical` na `<= 300` s, `timer-warning` na `<= 900` s, inače `timer-normal`. `timerLiveMessage` ide samo na točno 900, 300 i 60 te na `<= 0` („Vrijeme je isteklo.”).
- Ako je `expiresAt` već prošao pri učitavanju, stranica se i dalje nacrta. Prvi otkucaj spusti 0 na -1 i tek onda `timeUp` pošalje ispit. Izravan `/exams/take/:id` to radi i kad popis više ne nudi nastavak.
- Traka napretka je `progressbar` s brojem odgovorenih pitanja.
- `canSubmit` (sva pitanja imaju odgovor) samo stavlja klasu `ready` na „Pošalji ispit”. Gumb nije `disabled` zbog praznih polja. Dijalog „Potvrda slanja ispita” upozorava da će neodgovorena pitanja biti „netočni odgovori”, ali `confirmSubmit` ne gleda `canSubmit`. `POST` šalje `null`. Pregled `null` i dalje tretira kao neodgovoreno, ne kao netočno. Vidi [Pregled odgovora](#pregled-odgovora). U tom dijalogu je prolaz `passingScore` / `questions.length`. Stranica rezultata i dalje fiksira `/25`.
- `submitExam` staje samo ako `exam` fali. Ne gleda `isSubmitting`. „Pošalji ispit” i „Izađi” jesu `disabled` dok traje slanje, a gumb „Pošalji ispit” u dijalogu nije. `timeUp` zove `submitExam(true)` bez te provjere i ne gasi otvoreni dijalog. Istek dok je dijalog otvoren, ili dok prvi `POST` još traje, pošalje drugi `POST /exams/submit`. Pad prvog vrati `isSubmitting` na `false` i pokaže „Greška prilikom slanja ispita. Pokušajte ponovo.”
- Odgovori se pišu u `sessionStorage` pod ključem `exam-answers-{examId}`. Osvježavanje kartice ih vrati. Kvote i privatni način se gutaju. `timeSpent` u minutama mjeri se od otvaranja komponente, ne od `createdAt` ispita, pa nastavak nakon izlaska ne zbraja prijašnje sjedenje.
- Predaja je `POST /exams/submit` s `{ examId, answers, timeSpent }`. Uspjeh briše spremljene odgovore i otvara `/exams/result/:id`. To je jedino mjesto koje briše ključ.
- Na širini do 768 px mreža pitanja je skrivena dok korisnik ne uključi „Prikaži pitanja”. Oznaka gumba (`questionNavLabel`) kaže je li pitanje trenutno, odgovoreno ili neodgovoreno. Odabir pitanja sklapa mrežu.

„Izađi” otvara „Potvrda izlaska”. Tekst kaže „Sav napredak će biti izgubljen.” `confirmExit` samo gasi interval i ide na `/exams`. `sessionStorage` ostaje, pa povratak na isti `/exams/take/:id` vrati odgovore. Novi ulazak opet jednom pročita `expiresAt`, pa odbrojava lokalno. Nema `canDeactivate`: povratak preglednika preskače dijalog i ispit se ne predaje. Aktivan ispit se može nastaviti dok ne istekne.

### Rezultat

Predaja otvara `/exams/result/:id` i u stanje rute stavlja `{ result, autoSubmit }`. `ExamResultComponent` u konstruktoru čita `getCurrentNavigation()`. Ako je `result` u tom stanju, API se ne zove. `autoSubmit` uključuje natpis „Ispit je automatski poslan jer je vrijeme isteklo.” i način završetka „Automatski (isteklo vrijeme)”. Osvježavanje ili izravan link to stanje nemaju: `autoSubmit` ostaje `false`, pa istek nakon reloada izgleda kao ručna predaja.

Bez stanja stranica zove `GET /exams/attempts/:id/review`. Nema `:id` ili pad poziva vodi na `/exams`. Iz pregleda složi rezultat i poruku iz `passed` („Čestitamo!…” ili „Nažalost, niste položili…”). Bedž „POLOŽEN ISPIT” / „NEPOLOŽEN ISPIT” isto čita `passed`. `passingScore` se ne gleda.

Prikaz bodova je fiksno `/ 25`. Postotak je `Math.round(score / 25 * 100)`. „Netočnih odgovora” je `25 - score`, pa bod iznad 25 iscrtava negativan broj. Tekst prolaza kaže da treba 20 točnih (80%). Konfeti traju 3 s samo kad je `passed`. Opis ocjene ide posebno od bedža: od 90 „Odličan rezultat!”, od 80 „Vrlo dobar rezultat!”, od 70 „Dobar rezultat!”, od 60 „Zadovoljavajući rezultat”, od 40 „Nedovoljan rezultat”, inače „Potrebno je više vježbanja”. Klasa kruga je `score-excellent` od 80, `score-good` od 60, `score-average` od 40, inače `score-poor`.

`timeSpent` je već u minutama: ispod 60 je „N min”, inače „Nh Nmin”. Datum je `hr-HR` s danom, mjesecom, godinom, satom i minutom.

„Pokušaj ponovo” vidi se samo kad `passed` nije istina. Zove `POST /exams/generate` i otvara `/exams/take/:id` novog ispita. Pad vodi na `/exams`. „Pregled odgovora” otvara `/exams/review/:id`. „Povratak na ispite” je `/exams`. Savjeti za pad spominju 1 sat, 25 pitanja i kategorije. Pregled odgovora kategorije ne grupira.

### Pregled odgovora

`/exams/review/:id` i gumb na `/exams` (`reviewAttempt`) šalju samo id. Uvijek ide `GET /exams/attempts/:id/review`. Bez id-a poruka je „Neispravni ID pokušaja.” Pad poziva ostavlja „Greška prilikom učitavanja pregleda pokušaja.” i ne preusmjerava. Ako `exam` ili `exam.questions` fali, poruka je „Podaci o ispitu nisu dostupni.”

Točnost je lokalna. Odgovor je točan samo kad nije `null` i jednak je `correctAnswer`. `null` je neodgovoreno, ne netočno. Filteri su sva pitanja, točni, netočni i neodgovoreni. Prazan filter piše „Nema pitanja za prikaz s odabranim filtrom.” Postotak u sažetku je opet `score / 25`, ne duljina `questions`. Naslov je `exam.title` ili „Sudački Ispit”. Ime je `user.name`. „Povratak” vodi na `/exams`, ne na rezultat.

### Admin na `/exams`

Samo `isAdminUser` vuče:

| Poziv | Namjena |
| --- | --- |
| `GET /exams/stats` | aktivna pitanja, broj pokušaja, `passRate` |
| `GET /exams/questions` | cijela baza; filter i stranice su na klijentu, 10 po stranici |
| `POST` / `PUT /exams/questions/:id` | tekst, točan odgovor (`true`/`false`), `isActive`. `category` model ima, obrazac je ne šalje. |
| `DELETE /exams/questions/:id` | brisanje nakon potvrde |
| `GET /exams/attempts/all` | svi pokušaji; pretraga po imenu i naslovu |
| `DELETE /exams/attempts/:id` | brisanje pokušaja; vidi zamku ispod |

Vlastiti pokušaji (`GET /exams/attempts`) vide se svima i nisu straničeni. Pregled odgovora je `GET /exams/attempts/:id/review` i otvoren je i običnom korisniku za njegov red. Brisanje u vlastitoj tablici vidi samo admin. Točan odgovor na pitanju u tijeku ispita klijent ne očekuje (`correctAnswer` je označen kao admin-only na modelu).

Baza pitanja: pretraga je podniz `questionText` nakon `trim` i `toLowerCase`. Kategorija se ne traži. Stranica ima 10 redova, prozor je tekuća ± 2. Svaka izmjena pretrage vraća na stranicu 1. Natpis kaže da neaktivno pitanje ostaje u bazi, ali se ne bira u novi ispit. Klijent to ne filtrira; `POST /exams/generate` i dalje šalje `{}`.

Novi obrazac kreće s `correctAnswer: true` i `isActive: true`. Kućica „Aktivno” vidi se samo u uređivanju, pa se novo pitanje ne može spremiti kao neaktivno. Prazan tekst nakon `trim` staje s „Tekst pitanja je obavezan.” i API se ne zove. Payload je trimani tekst, boolean odgovor i `isActive`. Učitavanje u obrazac tretira `isActive !== false` kao aktivno. Greška iz `error.error` ima prednost pred „Greška prilikom dodavanja pitanja.” odnosno „…spremanja pitanja.” „Odustani” je ugašen dok traje spremanje. Zatvaranje, backdrop i Escape i dalje zovu `close()`. Izlaz modala je `closeModal`.

„Svi pokušaji” imaju isti raspored stranica. Pretraga je podniz `attemptUserName` ili naslova ispita. Placeholder spominje samo ime. Ime: populate-ani `name` i `surname`, pa `username`, inače „Nepoznat korisnik”. Kad je `userId` goli string, ćelija i pretraga vide „Korisnik”. Naslov retka: prazan `examId` je „Sudački ispit (Obrisan)”, objekt s `title` daje taj naslov, inače „Sudački ispit”. Status je `passed`: „Položen” ili „Nepoložen”. Bodovi se ne preračunavaju.

Brisanje traži id samo u `userAttempts` (vlastiti `GET /exams/attempts`). Tuđi red u „Svi pokušaji” ne otvara dijalog i ne šalje `DELETE`, iako natpis sekcije kaže da admin može obrisati pokušaj. Vlastiti red, uključujući isti zapis u admin tablici, otvara potvrdu. Uspjeh ponovo vuče obje liste. Pad je „Greška prilikom brisanja pokušaja ispita.”

`GET/POST/PUT/DELETE /exams` (kolekcija, bez `:id`) postoje na servisu, ali ih nijedan ekran ne zove. `GET /exams/:id` zove samo rješavanje.

## Odsustvo

Servis: `src/app/services/absence.service.ts`. Model veže zapis na `userPersonalCode`, ne na Mongo id korisnika.

| Tko | Poziv | Što vidi |
| --- | --- | --- |
| Sudac, delegat, kontrolor | `GET /absence/my` | samo svoje |
| Admin ili povjerenik (`canSeeAllGames`) | `GET /absence?page=1&limit=1000` | tuđi pregled; klijent odbacuje `totalPages` |

`getAllAbsences()` bez argumenata šalje `limit=100`. To zovu statistika, modal utakmice i brojač odsustva na admin početnoj. Više od 1000 zapisa se ne prikaže ni na `/absence`. `getAllAbsencesPaginated` postoji, stranica ga ne koristi.

Pregled povjerenika i admina po zadanom filtrira ulogu `Sudac`. Filter uloge nudi samo `Sudac`, `Delegat`, `Kontrolor`.

- Admin na ovoj stranici ne kreira vlastito odsustvo (`canCreateOwnAbsence` je `!isAdmin`).
- Povjerenik vidi nadzirana odsustva i i dalje može kreirati, uređivati i brisati svoje.
- Urediti ili obrisati može samo vlasnik, i samo ako kraj nije prije današnjeg datuma (lokalna ponoć).
- Na već započetom odsustvu početak je zaključan. Na završenom je zaključan i kraj. Kraj ne smije biti prije početka. Razlog nije obavezan.
- `POST /absence` šalje `startDate`, `endDate`, `userPersonalCode`, opcionalni `reason`. `PUT /absence/:id` ne mijenja osobni broj.

### Tri tablice

`categorizeAbsences` dijeli i vlastita i nadzirana odsustva. „Danas” je lokalna ponoć. Početak se prije usporedbe spusti na ponoć tog lokalnog dana, kraj na 23:59:59.999.

| Sekcija | Uvjet | Sort |
| --- | --- | --- |
| Buduća odsustva | početak > danas | `startDate` uzlazno |
| Trenutna odsustva | početak ≤ danas i kraj ≥ danas | `startDate` uzlazno |
| Prošla odsustva | ostalo | `endDate` silazno |

Urediti i obrisati i dalje gleda `isPastAbsence`: kraj na lokalnoj ponoći nije prije današnje ponoći. Zadnji kalendarski dan ostaje u „Trenutna odsustva” i ostaje uredljiv. Kartica na `/home` kraj ne gura na kraj dana. Vidi [Uloge, rute, korisnici, popis utakmica i nominacije](uloge-i-nominacije.md).

Svaka tablica ima 10 redova, prozor ± 2. Svaka izmjena filtera (`updatePagination`) vraća sve tri stranice na 1. Na širini do 693 px filteri su iza gumba s `aria-expanded`. „Očisti” na toj širini i zatvara ladicu. Šire od 693 px resize je gasi.

| Filter | Pravilo |
| --- | --- |
| ID | podniz `displayId` (`includes`), ne prefiks kao na popisu utakmica |
| Korisnik | podniz `userName`, samo u nadzoru. Red bez `userName` ostaje |
| Uloga | točan naziv u `userRole` razdvojenom zarezom. Vlastiti red (`userPersonalCode`) preskače filter. Zadano `Sudac` kad je nadzor |
| Početak i kraj | točan lokalni dan, ne raspon. Ako su oba upisana, oba moraju odgovarati |

Datumi u `POST /absence` i `PUT /absence/:id` su `YYYY-MM-DD` iz polja. Uređivanje u polje stavlja prvih 10 znakova ako niz tako počinje (`formatDateForInput`), pa se dan ne reže preko `toISOString` kao na obrascu korisnika. Razlog se trim-a; prazan se ne šalje. Započeto odsustvo ne šalje `startDate` (kraj ne smije biti prije danas, `min` je današnji datum). Završeno šalje samo razlog. `isFormValid` tad prolazi i bez datuma. `save` ne šalje drugi poziv dok je `isSubmitting`.

### Poruke greške

Izvor je string `error.error.error`. Poznati podniz ima prednost pred statusom. Nepoznat string se prikazuje kako jest. Bez stringa ostaje status, pa generička rečenica. Toast uspjeha traje 5 s, toast greške 7 s.

`invalid date` na `POST` i `PUT` daje „Neispravni datumi. Molimo provjerite unos.” Status 400 bez tog teksta daje „Neispravni podaci. Molimo provjerite unos.”

| Poziv | Uvjet | Rečenica |
| --- | --- | --- |
| `POST` | `already exists`, `overlaps` ili 409 | „Već postoji odsustvo za odabrani vremenski period.” |
| `POST` | `past date` | „Ne možete kreirati odsustvo za prošli datum.” |
| `POST` | `Access denied` ili 403 | „Nemate dozvolu za kreiranje odsustva.” |
| `PUT` | `already exists`, `overlaps` ili 409 | „Odabrani vremenski period se preklapa s postojećim odsustvom.” |
| `PUT` | `past date` | „Ne možete ažurirati odsustvo za prošli datum.” |
| `PUT` | `Access denied` ili 403 | „Nemate dozvolu za ažuriranje odsustva.” |
| `PUT` | `not found` ili 404 | „Odsustvo nije pronađeno.” |
| `DELETE` | `cannot delete active` | „Ne možete obrisati aktivno odsustvo.” |
| `DELETE` | `cannot delete past` | „Ne možete obrisati završeno odsustvo.” |
| `DELETE` | `Access denied` ili 403 | „Nemate dozvolu za brisanje odsustva.” |
| `DELETE` | `not found` ili 404 | „Odsustvo nije pronađeno.” |
| `DELETE` | 400 bez tog teksta | „Ne možete obrisati ovo odsustvo.” |

Inače: „Greška pri kreiranju odsustva. Molimo pokušajte ponovo.” Ista rečenica postoji za ažuriranje i za brisanje.

Odsustvo ulazi u nominaciju: dan unutar raspona čini osobu nedostupnom, a modal kraj dana gura na 23:59:59. Kartica na `/home` (`activeAbsences`) uspoređuje `startDate` i `endDate` sa satom bez tog pomaka. Vidi [Uloge, rute, popis utakmica i nominacije](uloge-i-nominacije.md).

## Putni nalozi

Servis: `src/app/services/travel-expense.service.ts`. Stanja na listi: `Predano`, `Odbijeno`, `Potvrđeno`.

| Poziv | Tko ga zove |
| --- | --- |
| `GET /travel-expense/my?page&limit` | korisnik bez pregleda svih utakmica (`getCurrentUserTravelExpenses`). Izvan preglednika vraća prazan niz i ne zove API. |
| `GET /travel-expense?page&limit` | admin ili povjerenik (`getAllTravelExpenses`), te statistika |
| `GET /travel-expense?id&assignmentRole&userName&state` | `getTravelExpensesWithFilters`. Nijedan ekran ga ne zove i ne dodaje `page` ni `limit`. |
| `GET /travel-expense/eligible-games` | utakmice za novi nalog; izvan preglednika vraća prazan niz |
| `POST /travel-expense` | `FormData` predaja |
| `GET /travel-expense/:id` | detalj |
| `PATCH /travel-expense/:id/review` | `{ action: 'approve' \| 'reject', reviewComments }`. Gumbi su na detalju, ne na listi. Vidi niže. |
| `GET /travel-expense/:id/files/:kind` | `kind` je `nalog`, `fuel` ili `toll` |
| `GET /travel-expense/template` | predložak |
| `DELETE /travel-expense/:id` | admin uvijek; vlasnik samo dok je `Odbijeno` |

`getCurrentUserTravelExpenses` i `getAllTravelExpenses` bez argumenata šalju `page=1` i `limit=100`. Odgovor `{ expenses, total, currentPage, totalPages }` se skida na niz `expenses`. Goli niz i dalje prolazi (`unwrapExpenses`). `null` i tijelo bez `expenses` daju `[]`. `total` i `totalPages` se bacaju, pa ekran ne zna da ima još stranica.

`/expenses` i početna zovu te metode bez argumenata. Statistika isto, preko `getAllTravelExpenses()`. Nalog izvan prve stotice ne ulazi u listu, klijentske filtere ni brojače na početnoj.

Na početnoj, korisniku se u „na čekanju” broje i `Predano` i `Odbijeno`. Pregled svih računa samo `Predano`.

### Tko vidi listu

`showNamedOverview` je admin ili povjerenik (`canSeeAllGames`, a admin se ne broji kao „nadzor”). Oni zovu `getAllTravelExpenses`. Službena osoba zove `getCurrentUserTravelExpenses`. Gumb „Novi putni nalog” vidi svatko; klijent ga ne skriva adminu. Natpis kaže da službena osoba predaje nalog za utakmicu s prihvaćenom nominacijom. Koje su to utakmice odlučuje `GET /travel-expense/eligible-games`, ne filter na klijentu.

Tri sekcije (`Predano`, `Odbijeno`, `Potvrđeno`) sortirane su po `createdAt` silazno. Nedostajući datum ide na kraj. Svaka sekcija ima 10 redova. Izmjena filtera vraća sve tri stranice na 1. Ponovno učitavanje nakon predaje ili brisanja stranicu ne dira (`applyFilters(false)`). Na širini do 693 px filteri su iza gumba s `aria-expanded`, isto kao popis utakmica.

| Filter | Pravilo |
| --- | --- |
| ID | podniz `displayId`, ne Mongo `_id` |
| Uloga | točan `assignmentRole`; vidi se samo u nadzoru, zadano `Sudac`. Vlastiti nalog prolazi i kad uloga ne odgovara |
| Korisnik | podniz `travelExpensePersonName` (`userName`/`userSurname`, pa populate-ani `userId`) |
| Godina i mjesec | lokalni `getFullYear` / `CROATIAN_MONTHS[getMonth()]` datuma utakmice. Godine u izborniku su samo 2024–2027. Ako je `gameId` string, a ne objekt, oba filtera zapis izbacuju |
| Status | točan `state` |

„Očisti” ulogu u nadzoru vraća na `Sudac`, ostalima na prazno. Brisanje na listi: admin uvijek, vlasnik samo dok je `Odbijeno`. Ako tijelo nema string `error`, status 400, 403 i 404 dobiju hrvatsku rečenicu. Toast na ovoj listi traje 4 s za uspjeh i 6 s za grešku brisanja, ne 5 s / 7 s kao na detalju. Gumb „Pregled” samo otvara `/expenses/:id`. Servis nema `PUT` naloga.

`?message=deleted` nakon brisanja s detalja pokaže „Putni nalog je obrisan.” i odmah skine query (`replaceUrl`).

### Predaja

Modal (`expenses-modal`) pri otvaranju resetira formu i zove `GET /travel-expense/eligible-games`. Pad poziva prazni izbornik i javlja „Nije moguće učitati utakmice za nalog.” Natpis stavke je lokalni datum, vrijeme, ekipe i `assignmentRole`.

Predložak je `GET /travel-expense/template`, spremljen kao `Putni nalog HKS.xls`.

`POST /travel-expense` je `FormData`:

| Polje | Pravilo |
| --- | --- |
| `gameId` | obavezan |
| `usedHighway` | string `"true"` ili `"false"`, ne boolean |
| `nalog` | obavezan; nastavak imena `.xls`, `.xlsx` ili `.pdf` |
| `fuelReceipt` | obavezan PDF |
| `tollReceipt` | samo ako je autocesta uključena, i tada obavezan PDF |

Nastavak se gleda na imenu datoteke (`toLowerCase`), ne na MIME tipu. Gašenje autoceste briše odabrani račun cestarine i ne šalje ga. Dok `isLoading`, backdrop i zatvaranje ne rade. `submit` sam `isLoading` ne gleda. Gumb „Predaj nalog” jest `[disabled]="isLoading"`, ali drugi poziv prije tog flaga šalje drugi `POST /travel-expense`.

Poruke prije poziva: „Odaberite utakmicu.”, „Priložite putni nalog i PDF računa goriva.”, „Putni nalog mora biti .xls, .xlsx ili PDF.”, „Račun goriva mora biti PDF.”, „Za autocestu priložite PDF računa cestarine.”, „Račun cestarine mora biti PDF.” Pad predloška je „Preuzimanje predloška nije uspjelo.” Pad predaje je `error.error.error` ili „Predaja putnog naloga nije uspjela.”

Uspjeh javlja „Putni nalog je predan.”, ponovo vuče listu i, ako odgovor ima `id` ili `_id`, otvara `/expenses/:id`.

Na odbijenom detalju vlasnik vidi da nalog treba predati ponovo istim obrascem. Posebnog uređivanja nema.

### Odobrenje i odbijanje

`shouldShowAdminReview` traži stanje `Predano`, da gledatelj nije vlasnik, i da je admin ili `Povjerenik natjecanja`. Vlasnik koji je ujedno admin ili povjerenik natjecanja svoje gumbe ne vidi. `Povjerenik za službene osobe` listu vidi, gumbe ne.

„Odobri” šalje `reviewComments: ""`. „Odbij” otvara `app-reason-modal` s `minLength` 1 i `maxLength` 500. Prazna napomena nakon `trim` ne zove API; poruka je „Unesite napomenu što korisnik treba ispraviti.” To nije prag od 10 znakova kao kod odbijanja nominacije.

Prilozi se crtaju samo ako zapis ima `nalogFile` ili `fuelReceiptFile`. Cestarina se crta uz to samo kad je `usedHighway`. Preuzimanje je `GET /travel-expense/:id/files/:kind` kao blob, s `originalName` kao imenom datoteke.

### Stranica `/expenses/:id`

`ExpenseReportDetailsComponent` prvo zove `getCurrentUser`. Greška tog poziva vodi na `/login` i detalj se ne crta. Odgovor bez korisnika (`normalizeUser` vrati `null`) ostavlja „Učitavanje putnog naloga…”: `isLoading` ostaje `true`. Tek s korisnikom ide `GET /travel-expense/:id`.

Pad tog GET-a pali toast „Greška pri učitavanju putnog naloga.” i, jer `report` ostaje prazan, i blok „Putni nalog nije pronađen.” s gumbom na `/expenses`. Toast uspjeha traje 5 s, toast greške 7 s. Tekst greške brisanja i pregleda je `error.error.error`, inače „Greška pri brisanju naloga.” ili „Greška pri pregledu naloga.”

Naslov na stranici je `Putni nalog | {ime}`. Redovi su `displayId`, utakmica, dvorana, natjecanje, `assignmentRole`, korisnik, autocesta („Da” / „Ne” iz `usedHighway`), `createdAt` (`hr-HR`, datum i minuta) i `state`. `reviewComments`, kad postoji, idu pod „Napomena pregleda”.

Vlasništvo uspoređuje id iz `_id` ili `id`, i kad je ugniježđen objekt. Gumb za brisanje na detalju piše „Izbriši”. Uspjeh odobrenja je „Nalog je odobren.”, odbijanja „Nalog je vraćen korisniku na ispravak.” Dok `isReviewing`, dijalog odbijanja se ne zatvara.

### Tablica dnevnica se ne crta

Živi obrazac iznose ne računa. `getTravelExpenseRate` i `TRAVEL_EXPENSE_RATES` (2025./26., i obrnuti smjer, nepoznat par je `null`) zove samo `app-modal-expense-report-details`. Taj modal nije uvezen ni u jedan predložak, pa tablica gradova na ekranu ne postoji. Statistika i dalje forsira iznose na 0. Vidi [Statistika, katalog i osobe za nominaciju](statistika-katalog-osobe.md).

Obavijest o odobrenju ili odbijanju (`EXPENSE_APPROVED`, `EXPENSE_REJECTED`) otvara `/expenses/:id` ako payload ima `travelExpenseId`.

Statistika naloga broji komade, ne iznose. Vidi [Statistika, katalog i osobe za nominaciju](statistika-katalog-osobe.md).
