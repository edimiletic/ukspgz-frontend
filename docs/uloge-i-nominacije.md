# Uloge, rute, korisnici, popis utakmica i nominacije

Izvor pravila je `src/app/model/roles.ts`. Rute su u `src/app/app.routes.ts`, izbornik u `src/app/components/sidebar/sidebar.component.ts`. Sučelje je na hrvatskom.

`Kontrolor` je uloga na utakmici. Poseban ekran za ocjenjivanje (Kontrola) više ne postoji.

## Uloge

| Uloga | Što klijent dopušta |
| --- | --- |
| `Admin` | Sve provjere uloga prolaze. Vidi sve utakmice, statistiku i osobe za nominaciju. Jedini ulazi na `/users`. |
| `Povjerenik natjecanja` | Kalendar natjecanja koja su mu dodijeljena. Odobrava i odbija putne naloge. Vidi statistiku i osobe za nominaciju. |
| `Povjerenik za službene osobe` | Nominira suca, delegata i kontrolora na svojim natjecanjima. Vidi statistiku i osobe za nominaciju. Ne odobrava putne naloge. |
| `Sudac`, `Delegat`, `Kontrolor` | Dodjele na utakmici. Vide vlastite utakmice, odsustva i putne naloge. |

Povjerenik bez popisa natjecanja (`competitions: []`) tretira se kao da pokriva sva natjecanja iz `ALL_COMPETITIONS`. Admin uvijek pokriva sva.

`normalizeRoleAssignments` pri `GET /me` i prijavi kanonizira imena, pa odbaci svako natjecanje koje nije u `ALL_COMPETITIONS`. Test to pokriva za suca: `NEPOSTOJI` nestane, `FAVBET PREMIJER LIGA` postane `SuperSport Premijer liga`. Ako povjereniku ostanu samo takva nepoznata imena, `competitions` postane `[]` i klijent ga tretira kao da pokriva sva natjecanja. Nova liga mora ući u `ALL_COMPETITIONS` i `COMPETITION_RANK`, inače se dodjela na klijentu izgubi ili proširi.

`pickPrimaryRole` bira `Admin` čim je ta uloga u popisu, pa tek onda prvu terensku ulogu (`Sudac`, `Delegat`, `Kontrolor`). Korisnik koji je i admin i sudac u sesiji ostaje `Admin`. Bez ijedne prepoznate uloge helper vrati `Sudac`, a `roles` ostane `[]`. `isFieldOfficial` na početnoj gleda `userHasRole` po `GAME_ASSIGNMENT_ROLES`, ne polje `role`, pa ta sesija nema sandučić ni karticu ispita. `AuthService.isReferee` gleda ista tri imena i nijedan ekran ga ne zove.

## Nespojive uloge

Obrazac korisnika (`user-form-modal`) odbija kombinacije iz `INCOMPATIBLE_ROLE_PAIRS`:

- Sudac + Delegat
- Sudac + Kontrolor
- Delegat + Kontrolor
- Sudac + Povjerenik natjecanja

Mora biti odabrana barem jedna uloga. Povjerenik mora imati barem jedno natjecanje. Zauzetost lige klijent samo prikazuje i, u jednom slučaju, blokira spremanje; ne šalje izmjenu prethodnom povjereniku. Vidi [Popis korisnika](#popis-korisnika).

Za suca su obavezni `rang` (`Državni sudac` ili `Županijski sudac`) i `najvisaLiga`. Za delegata i kontrolora obavezna je samo `najvisaLiga`. Lozinku admin ne upisuje; vidi [Sesija i lozinke](sesija-i-lozinke.md).

## Popis korisnika

Stranica je `/users` (`users.component`). Ulaz je samo admin. Jedan poziv: `GET /users`, cijeli niz, bez `page`. `getUserById` je na `UserService` i ovaj ekran ga ne zove.

Filter je na klijentu (`userMatchesFilters`). Uloga mora točno odgovarati imenu iz `getRoleNames`. Pretraga je podniz nakon `trim` i `toLowerCase`, po `name`, `surname`, `username`, `email` i `personalCode`. Placeholder ne spominje osobni broj, ali se on pretražuje. Svaka izmjena filtera vraća na stranicu 1. Stranica ima 10 redova. Toast traje 4 sekunde.

Stupac Liga je `leagueColumnParts`:

- terenska uloga (`Sudac`, `Delegat`, `Kontrolor`) pokazuje `najvisaLiga`, ili „—” ako je prazna;
- povjerenik pokazuje `getManagedCompetitions`. `null` postaje „Sva natjecanja”: to je admin čim je ta uloga u zapisu, i povjerenik čija dodjela ima prazan `competitions`. Prazan niz je „—”. Samo `Admin`, bez terenske i bez povjereničke uloge, u stupcu ima „—”.

Osoba s obje vrste uloge dobije oba retka, „Teren” i „Nadzor”.

Brisanje vlastitog `_id` (`getCurrentUserId`, pa `id`) je `disabled`. Tuđi `DELETE /users/:id` ide nakon potvrde. Dok poziv traje, dijalog se ne zatvara. Natpis na stranici kaže da API odbija brisanje osobe s nominacijama ili zadnjeg povjerenika lige. Klijent to prije poziva ne provjerava. Tekst odbijenice je `apiErrorMessage`: string tijelo, pa `error`, pa `message`, inače „Brisanje nije uspjelo.”

### Što obrazac šalje

Obavezna polja: `username`, `name`, `surname`, `email` (`Validators.email`), `birthdate`, `personalCode`, `address`. Sva osim datuma se trimaju. Poruka za lošu e-poštu je „E-pošta mora biti ispravna, npr. ime.prezime@domena.hr.” U predlošku `@` mora biti `&#64;`.

`buildRoleAssignments` povjereniku šalje odabrane lige, a svakoj drugoj ulozi `competitions: []`. `rang` ide samo ako je odabran `Sudac`, `najvisaLiga` samo ako je odabran sudac, delegat ili kontrolor. Inače payload ima prazan string, pa stara vrijednost ne ostaje.

Zauzetost je `commissionerHolders` nad već učitanim nizom, bez korisnika koji se uređuje. Prazan `competitions` na povjereniku računa se kao `ALL_COMPETITIONS`. Ako dvije osobe drže istu ligu iste uloge, ostaje prva u nizu. Natpis „preuzima se od …” je samo tekst uz checkbox. Spremanje je jedan `POST /users` ili `PUT /users/:id` za osobu u obrascu. Klijent prethodnog nositelja ne ažurira.

Spremanje staje ako bi nositelj ostao bez ijedne uloge (`remainingRolesAfterCommissionerTake` vrati prazan niz). Poruka traži da mu se u Uredi prvo doda druga uloga ili ostavi barem jedna liga. Ako mu ostaje druga uloga ili druga liga, spremanje prolazi, i dalje bez poziva na njegov zapis.

`toDateInputValue` u polje datuma stavlja prvih 10 znakova. `Date` ide kroz `toISOString()`, pa lokalna ponoć u polju može biti prethodni UTC dan.

Novi korisnik otvara dijalog linka samo ako `POST` vrati `inviteUrl`. `PUT` taj dijalog ne otvara. Gumb „Novi link za lozinku” i izlaz `requestResetLink` zovu `POST /users/:id/password-reset-link`. Vidi [Sesija i lozinke](sesija-i-lozinke.md).

## Rute

`/login` (`AuthComponent`) i `/set-password` su izvan ljuske: nema zaglavlja, izbornika ni podnožja. Sve ostalo je lazy i sjedi u `AppShellComponent` iza `AuthGuard`. Ljuska crta skip link na `#glavni-sadrzaj`, `HeaderComponent`, `SidebarComponent` dok list ruta nema `hideSidebar`, i `FooterComponent`.

| Putanja | Tko prolazi guard |
| --- | --- |
| `/login`, `/set-password` | javno |
| `/home`, `/assigned`, `/absence`, `/expenses`, `/expenses/:id`, `/documents`, `/exams`, `/notifications` | prijavljeni korisnik |
| `/exams/take/:id`, `/exams/result/:id`, `/exams/review/:id` | prijavljeni; sidebar je skriven (`hideSidebar`) |
| `/statistics` | `canViewStatistics`: admin ili bilo koji povjerenik |
| `/eligible-officials` | `canViewEligibleOfficials`: admin ili bilo koji povjerenik |
| `/users` | samo admin |

Kod `!isPlatformBrowser` guardovi vraćaju `true`. Trenutni build tu granu ne pokreće; vidi [Build](../README.md#build). U pregledniku ograničenje vrijedi nakon `GET /me`.

Kad je korisnik već u sesiji, a uloga ne prolazi:

| Guard | `message` |
| --- | --- |
| `AdminGuard` | „Nemate pristup ovoj stranici. Samo administratori mogu pristupiti.” |
| `StatisticsGuard` | „Nemate pristup statistici.” |
| `EligibleOfficialsGuard` | „Nemate pristup popisu osoba za nominaciju.” |

Sva tri idu na `/home` s `replaceUrl`, `error=access_denied` i tim `message`. `HomeComponent` query ne čita, pa se rečenica ne prikaže. `AuthGuard` na korisnika koji fali ili na grešku `GET /me` ide na `/login`, isto `replaceUrl`, bez queryja.

Nepoznata adresa ispod ljuske (`path: '**'`) je `NotFoundComponent`: „Stranica nije pronađena”, „Tražena adresa ne postoji.”, link na `/home`. I ona traži prijavu, jer sjedi u `AppShellComponent`.

`/documents` (`basket-rules`) ne zove API. Popis je konstanta `documents` u `BasketRulesComponent`: naslov, datum, izvor, naslovnica i puni URL na HKS ili FIBA. Svaka stavka je `<a target="_blank" rel="noopener noreferrer">`. Klijent datoteke ne preuzima i ne sprema. Izmjena popisa je izmjena koda i novi deploy. Preglednik mora smjeti otvoriti `hks-cbf.hr` i `library.fibairef.basketball`.

### Naslov kartice

Naslov u kartici ostaje `UHKS IS` iz `src/index.html`. Nijedan ekran ne zove `Title.setTitle`.

`data.title` na ruti drži hrvatski naziv. `documentTitle` i `leafRouteTitle` u `src/app/utils/document-title.ts` od tog polja slože `{naslov} — UHKS`, ali ih nijedan ekran ne zove. `UhksTitleStrategy` u `src/app/page-title.strategy.ts` isto doda ` — UHKS`, preko `buildTitle`. `buildTitle` čita routerovo polje `title`, a rute postavljaju `data.title`. `app.config.ts` strategiju ne daje `provideRouter`-u. Test zamijeni `buildTitle` gotovim nizom, pa prolazi i dok kartica ostaje `UHKS IS`.

### Izbornik

`/` preusmjerava na `home`. Stavke su stvarni `routerLink`ovi. Aktivna stavka na `/home` traži točno poklapanje; ostale dovoljno je da ruta počinje tim putem. `/notifications` i `/expenses/:id` nisu u izborniku.

| Natpis | Putanja | Tko vidi stavku |
| --- | --- | --- |
| Početna stranica | `/home` | svaki prijavljeni |
| Moje utakmice | `/assigned` | svaki prijavljeni |
| Odsustvo | `/absence` | svaki prijavljeni |
| Putni troškovi | `/expenses` | svaki prijavljeni |
| Dokumenti | `/documents` | svaki prijavljeni |
| Ispiti | `/exams` | svaki prijavljeni |
| Korisnici | `/users` | samo admin |
| Osobe za nominaciju | `/eligible-officials` | `canViewEligibleOfficials` |
| Statistika | `/statistics` | `canViewStatistics` |

Na širini do 768 px klik na stavku zatvara ladicu. Povlačenje s lijevog ruba (`touchStartX` manji od 30, razmak veći od 50) je otvara, povlačenje ulijevo za više od 50 je zatvara. Escape na `document` zatvara otvorenu ladicu. Na toj širini otvorena ladica stavlja `body` na `overflow: hidden`, `position: fixed` i `width: 100%`. Širina iznad 768 px ladicu zatvara.

Gumb „Izbornik” u zaglavlju postoji dok je sidebar registriran (`SidebarNavService.isPresent$`). Stranice s `hideSidebar` komponentu uklone, `unregister` ladicu zatvori i gumb nestane.

## Odgovor na nominaciju

Terenska uloga (`isFieldOfficial`: bilo koja od `Sudac`, `Delegat`, `Kontrolor`) vidi sandučić „Nominacije koje čekaju odluku” na `/home` čim `GET /basketball-games/my-assignments` vrati dodjelu sa statusom `Pending` za trenutni `_id`.

Isti odgovor postoji na `/assigned`, ali gumbi su samo kad `canSeeAllGames` nije istina. Povjerenik koji vidi sve utakmice nema gumbe na listi; ako uz to ima terensku ulogu, odluku donosi s početne. Admin nema ni sandučić ni gumbe: početna za admina ne vuče vlastite dodjele.

Oba ekrana zovu `PATCH /basketball-games/:id/respond-assignment`:

```json
{ "response": "Accepted" }
{ "response": "Rejected", "rejectionReason": "…" }
```

Prihvat traži potvrdu. Odbijanje traži razlog od 10 do 500 znakova (`app-reason-modal`). Dok poziv traje, gumbi i zatvaranje dijaloga su zaključani. Uspjeh javlja da je povjerenik obaviješten i ponovo učitava početnu. Greška je „Greška pri odgovaranju na nominaciju.” Detalji u dijalogu su ekipe, datum i vrijeme, dvorana i natjecanje (`nominationDecisionDetails`).

## Nominacija utakmice

Modal je `EditGameModalComponent`, selektor `app-game-form-modal`, mapa `edit-game-modal/`. Korak 1 je `GameDetailsStepComponent`, korak 2 `GameNominationsStepComponent`. Pravila obrasca i dostupnosti su u `edit-game-modal.helpers.ts`. Enkapsulacija je `ViewEncapsulation.None`. Korak podataka traži natjecanje, različite domaćina i gosta, datum, vrijeme i mjesto. Ekipe i dvorane dolaze iz kataloga; vidi [Statistika, katalog i osobe za nominaciju](statistika-katalog-osobe.md).

Tko smije nominirati: admin ili `Povjerenik za službene osobe` za to natjecanje (`canNominateOfficials`). Popis dolazi s `GET /users/referees` i dijeli se po ulozi. Zatim `eligibleOfficials` izbacuje:

- osobu čiji je rang natjecanja (`COMPETITION_RANK` od `najvisaLiga`) niži od ranga utakmice;
- samog prijavljenog korisnika, osim ako je admin (`cannotNominateSelf`).

`isEligibleForCompetition` modal ne zove. Helper je u `roles.ts` i pokriven je testom: sudac i delegat prolaze uz cap, kontrolor samo ako je natjecanje u `TOP_PROFESSIONAL_COMPETITIONS` (kopija `ALL_COMPETITIONS`, bez `canonicalCompetition`, pa sirovi `FAVBET PREMIJER LIGA` ne prolazi). U padajućem izborniku kontrolor s dovoljnim `najvisaLiga` ostaje i na natjecanju izvan tih pet.

`FAVBET PREMIJER LIGA` se prije usporedbe svodi na `SuperSport Premijer liga` (`canonicalCompetition`). `getCompetitionRank` prvo traži kanonsko ime, pa sirovo, inače je 0.

`isWithinNominationCap` vrati `true` čim `najvisaLiga` ili natjecanje fali. Obrazac korisnika, dok je odabrana terenska uloga, praznu ligu ne pusti (`needsOfficialCap`). Popis s `GET /users/referees` helper ne popravlja: osoba bez lige prolazi cap. Ime koje nije u tablici ispod ima rang 0, pa ne prolazi nijedno poznato natjecanje. Izbornik „Najviša liga” nudi samo `ALL_COMPETITIONS`. Niže lige u mapi i dalje vrijede ako takav niz stigne s API-ja.

| Natjecanje | Rang |
| --- | --- |
| `SuperSport Premijer liga`, `FAVBET PREMIJER LIGA`, `KUP «K. ĆOSIĆ»` | 100 |
| `PRVA MUŠKA LIGA` | 80 |
| `ZAVRŠNI TURNIR ZA POPUNU PRVE MUŠKE LIGE` | 75 |
| `PREMIJER ŽENSKA LIGA`, `KUP «R. MEGLAJ-RIMAC»`, `PRVA ŽENSKA LIGA` | 70 |
| `DRUGE MUŠKE LIGE` | 50 |
| `TREĆE MUŠKE LIGE` | 40 |
| `ČETVRTE MUŠKE LIGE` | 30 |
| `JUNIORI`, `JUNIORKE` | 25 |
| `KADETI`, `KADETKINJE` | 20 |
| `MLAĐI KADETI`, `MLAĐE KADETKINJE` | 15 |
| `DJEČACI I DJEVOJČICE` | 10 |
| `NATJECANJE SREDNJIH ŠKOLA` | 8 |
| `NATJECANJE OSNOVNIH ŠKOLA` | 6 |
| `Natjecanje MINI KOŠARKA` | 4 |
| `3X3` | 3 |

Kad korisnik smije nominirati, spremanje traži tri suca na pozicijama 1–3, delegata i da nitko nije odabran dvaput. `populateRefereeAssignments` prvo izbaci `Rejected` (`isLiveNomination`). `sudacSlotsFromAssignments` uvijek vrati tri mjesta, brojeve 1, 2 i 3. Sudac čija je pozicija u tom rasponu ostaje na tom broju ako je mjesto prazno. Pozicija koja fali, koja se ponavlja ili koja je izvan 1–3 ide u prvo prazno mjesto i zadrži broj tog mjesta. Predložak crta sva tri izbornika, natpis je „Sudac {position}”. `addSudac` i `removeSudac` predložak ne zove. `addSudac` bi, da se pozove dok je niz kraći od 3, novom retku dao `position: length + 1`, pa bi praznina u sredini dobila već zauzet broj.

Kontrolor je obavezan (`isKontrolorRequired`) na SuperSportu uvijek, a na Kupu «K. Ćosić» samo kad su oba kluba u muškoj premijer ligi (SuperSport ili FAVBET). Lige klubova čitaju se iz kataloga po točnom imenu ekipe. Na ostalim natjecanjima kontrolor nije obavezan. Polje se ipak crta čim korisnik smije nominirati (`showKontrolorField`). Naslov je „Kontrolor (obavezno)” ili „Kontrolor (opcionalno)”. Prazan opcionalni kontrolor ne ide u `assign-referee`.

Osoba nije slobodna ako:

- datum utakmice pada u njezino odsustvo (uključivo, kraj dana je 23:59:59), ili
- istog dana ima `Accepted` ili `Pending` dodjelu strogo manje od 60 minuta (`timesOverlap`; 18:00 i 19:00 nisu sukob) na natjecanju čiji je rang veći ili jednak novom (`isBlockingScheduleConflict`).

Bez datuma i vremena klijent sve smatra slobodnima. Raspored dana je `GET /basketball-games/schedule/:date`.

Modal utakmice za provjeru dostupnosti zove `getAllAbsences()` bez argumenata, dakle `limit=100`. Popis odsustva na `/absence` traži 1000. Odsustvo izvan prve stotice ne blokira nominaciju u modalu.

### Već nominirana osoba ostaje odabrana

Pri uređivanju, `Pending` i `Accepted` dodjele ostaju u padajućem izborniku i kad osoba više ne prolazi cap ili dostupnost. `Rejected` se ne vraća.

`assignedOfficialFromNomination` od populate-anog `userId` složi privremeni zapis. Ako ime nije stiglo, prikaz je „Nominirana osoba”. `optionsWithSelected` taj zapis stavi na vrh ako ga filtrirana lista nema. `clearUnavailableSelections` na promjenu datuma ili vremena briše samo novi odabir; dodjelu koja je već na ovoj utakmici ne dira.

Uz datum i vrijeme, natpis „(N nedostupno zbog odsustva ili drugih utakmica)” broji suce i delegate koji ne prolaze tu provjeru. Bez datuma i vremena broj je 0 i natpis se ne crta. Kontrolor taj broj nema.

### Odbijene nominacije

Na postojećoj utakmici modal zove `GET /basketball-games/:id/rejection-history`. Nova utakmica poziv ne šalje. Pad ili prazan `rejections` ostavlja prazan niz i ne javlja grešku. Blok „Odbijene nominacije” je samo na koraku 2, a korak 2 postoji samo kad `shouldShowNominations()` (`canNominateOfficials` za tu ligu). Povjerenik natjecanja koji ne nominira i dalje pošalje GET čim otvori postojeću utakmicu, ali ostaje na koraku 1 i popis ne vidi.

Red je ime, prezime, `role` i `reason`. `rejectedAt` ide kroz `formatRejectionWhen` (`hr-HR`, dan, mjesec, godina, sat, minuta). Nevaljan datum izostavi vrijeme. `position` je na modelu i ne crta se. Redoslijed je onaj iz odgovora. `canViewNominationAudit` je isti uvjet kao `canNominateOfficials` i modal ga ne zove. `canAssignGameRole` isto nije vezan na izbornik. Brojevi odbijanja za statistiku su poseban poziv, `GET /basketball-games/rejection-counts`.

## Popis utakmica

Stranica je `/assigned` (`games-assigned`). Gumb „Kreiraj Utakmicu” vidi admin i `Povjerenik natjecanja` (`canManageCalendar()` bez natjecanja). Isti modal (`app-game-form-modal`) s početne otvara samo taj gumb na `/home`. `Povjerenik za službene osobe` bez kalendarske uloge vidi sve utakmice, ali ne kreira.

| Tko | Poziv |
| --- | --- |
| Admin ili bilo koji povjerenik (`canSeeAllGames`) | `GET /basketball-games` bez `page` i `limit`. Ostaje samo `games`; `pagination` se baca. |
| Terenska uloga | `GET /basketball-games/my-assignments` |

`GET /basketball-games/:id` (`getGameById`) nijedan ekran ne zove. Red se otvara iz već učitanog niza. Isto vrijedi za `GET .../available-positions/:role`, `GET .../referee-summary` i `GET .../referee/:refereeId/date/:date`. Raspored dana za modal jest u upotrebi: `GET /basketball-games/schedule/:date`. Statičke metode na `BasketballGame` (`getAvailablePositions`, `getNextAvailablePosition`, `getRefereeAssignmentSummary`, `areAllRefereesAccepted`, `isUserAssigned`) nisu vezane na ekran. U toj neiskorištenoj pomoći sudac ima pozicije 1–3, delegat i kontrolor po jednu.

Podjela je `categorizeGames`. Usporedba „prošla / nadolazi” je lokalni datum plus `time`, ne `status`.

| Gledatelj | Prva sekcija | Potvrđene | Povijest |
| --- | --- | --- | --- |
| Vidi sve | nadolazeće, naslov „Nadolazeće utakmice” | sekcija se ne crta | prošle |
| Službena osoba | vlastiti `Pending` | vlastiti `Accepted` koji još nisu prošli | vlastiti `Accepted` koji su prošli, i svaki vlastiti `Rejected` |

Odbijena utakmica koja tek treba biti odigrana službenoj osobi je u povijesti, ne u sandučiću. Otkazana utakmica u budućnosti povjereniku ostaje među nadolazećima; bedž je „Otkazano”. `Scheduled` u prošlosti, kad se vide sve utakmice, piše „Odigrano”.

### Natpis statusa

`gameStatusDisplay` ne čita isto polje za oba gledatelja. Sekcije i dalje idu po datumu i `assignmentStatus`, ne po ovom natpisu. Usporedba „prošla” je `gameDateTime`: `new Date(date)`, pa lokalni `setHours` iz `time`.

| Gledatelj | Izvor | Natpis | Klasa |
| --- | --- | --- | --- |
| Vidi sve, `Scheduled` i prošla | `status` | Odigrano | `status-accepted` |
| Vidi sve, `Scheduled` | `status` | Zakazano | `status-pending` |
| Vidi sve, `Ongoing` | `status` | U tijeku | `status-pending` |
| Vidi sve, `Completed` | `status` | Završeno | `status-accepted` |
| Vidi sve, `Cancelled` | `status` | Otkazano | `status-rejected` |
| Službena osoba, `Pending` | vlastiti `assignmentStatus` | Na čekanju | `status-pending` |
| Službena osoba, `Accepted` | vlastiti `assignmentStatus` | Prihvaćeno | `status-accepted` |
| Službena osoba, `Rejected` | vlastiti `assignmentStatus` | Odbijeno | `status-rejected` |

Službenoj osobi otkazana ili već odigrana utakmica i dalje piše „Prihvaćeno” ako je dodjela `Accepted`. Bez vlastite dodjele, ili s `assignmentStatus` izvan ta tri, natpis je sirovi `game.status`, a klasa je prazna. Nepoznat `status` u pregledu svih ostaje engleski niz i prazna klasa.

Filteri su na klijentu, prefiks (`startsWith`, `toLowerCase`) za dvoranu, ekipe i natjecanje, a datum je točan lokalni dan. Traka nema polje za `displayId`. `filterGames` i dalje ima `id` (prefiks `displayId`); forma piše samo `date`, `venue`, `homeTeam`, `awayTeam` i `competition`, pa `filters.id` ostaje `''`. Stranice su po 10, prozor je tekuća ± 2. Sužavanje filtra ne vraća na prvu stranicu; `paginate` samo spusti stranicu ako je iznad kraja. „Očisti” vraća stranice na 1. Na širini do 693 px filteri su iza gumba s `aria-expanded`; šire od toga se ladica gasi. To nije prag 768 px izbornika.

Gumbi prihvata i odbijanja na listi su samo kad `canSeeAllGames` nije istina, i samo u prvoj sekciji. Povjerenik s terenskom ulogom odluku donosi s početne.

Stupac uređivanja na nadolazećima vidi gledatelj koji vidi sve utakmice. Red se smije urediti ako utakmica nije prošla ili je gledatelj admin, i ako za to natjecanje smije kalendar ili nominaciju. Obriši na nadolazećima traži `canManageCalendar` za to natjecanje. Stupac akcija u povijesti vidi samo admin. `deleteGame` za prošlu utakmicu ništa ne radi ako korisnik nije admin. Brisanje je `DELETE /basketball-games/:id` nakon potvrde.

## Koraci i spremanje

Izbornik natjecanja je `getCalendarCompetitions`: admin i povjerenik natjecanja s praznim `competitions` dobiju `ALL_COMPETITIONS`, ostali povjerenici natjecanja samo svoje (već kanonizirane) lige. Natjecanje koje je već na utakmici, a nije u tom popisu, ostaje prva stavka. Prazan popis bez te stavke padne natrag na `ALL_COMPETITIONS`. `COMPETITION_RANK` ima i niže lige; obrazac ih sam ne nudi.

Na novoj utakmici modalov `canManageCalendar()` vraća `true`, pa su detalji otključani. Na postojećoj, detalji su zaključani ako korisnik za tu ligu nema kalendar. Tko smije samo nominirati otvara se na koraku 2.

Vrijeme je `app-time-select`: sat `00`–`23` i minuta `00`–`59`. U formu ide `HH:MM` tek kad su oba odabrana. Jedna prazna strana piše `''`, pa `gameFormError` vraća „Vrijeme je obavezno.” Isti string ide i na izlaz `timeChange`. `writeValue` prihvaća samo `/^([01]\d|2[0-3]):([0-5]\d)$/`. Drugi oblik (prazno, sekunde) briše oba izbornika.

Korak 1 prolazi `gameFormError` (natjecanje, različite ekipe, datum, vrijeme, mjesto). Ako korisnik ne nominira, „Spremi” / „Kreiraj utakmicu” odmah sprema. Inače „Dalje” otvara korak 2. Najraniji datum je danas, osim adminu na uređivanju (`getMinDate` prazan). `getMinDate` je lokalni kalendar (`getFullYear`, `getMonth`, `getDate`).

Uređivanje u polje datuma stavlja `date.split('T')[0]`. To je UTC datum iz niza, ne lokalni dan. `2026-12-27T23:00:00.000Z` u polju ostaje `2026-12-27`, iako je u Hrvatskoj već 28. prosinca. `POST` i `PUT` taj `YYYY-MM-DD` vrate kakav jest. Niz bez `T` ostaje cijeli.

Status se crta samo pri uređivanju: `Scheduled` Zakazano, `Ongoing` U tijeku, `Completed` Završeno, `Cancelled` Otkazano. Kreiranje polje ne crta i u `POST` ga ne šalje. Na `PUT` status ide samo unutar `canManageCalendar()` za tu ligu. Inače je cijeli korak 1 `disabled`, pa tko smije samo nominirati status ne mijenja. `Cancelled` na klijentu ne seli red; nakon ponovnog učitavanja buduća otkazana utakmica i dalje je među nadolazećima. Vidi [Natpis statusa](#natpis-statusa).

`notes` („Napomene”) nije u `gameFormError`. Trim ide u `POST` i u `PUT`, uključujući prazan string. Popis, početna i bedž `notes` ne crtaju.

Kreiranje: `POST /basketball-games`, zatim redom `POST /basketball-games/:id/assign-referee`. Pad jedne dodjele ne ruši utakmicu; poruka navede uloge koje nisu dodijeljene. Uređivanje prvo skida, mijenja poziciju i dodaje, pa tek onda šalje `PUT` ako korisnik smije kalendar. Pad `PUT`-a ostavlja već promijenjene dodjele. Pad `DELETE .../remove-referee/:assignmentId` ili nove dodjele prekida ostatak i javlja „Greška pri ažuriranju utakmice.” Promjena samo pozicije (`PATCH .../referee-assignment/:assignmentId`) koja padne ostaje `console.warn` i ne prekida spremanje.

Ako `assign-referee` vrati `releasedNominations`, toast doda „Niže nominacije su puštene i trebaju novu osobu” i navede utakmice. Klijent ne bira koje. `POST .../colleague-replacement` s `{ removedUserIds, addedUserIds }` ide samo kad je netko skinut i netko tko prije uopće nije bio na utakmici dodan. Pad tog poziva ne kvari spremanje. Nakon uspjeha `/assigned` ponovo vuče listu, a početna ponovo vuče nadzornu ploču.

## Zatvaranje modala utakmice

Backdrop, Escape, „Odustani” i gumb za zatvaranje zovu `closeModal`. Nema usporedbe skice ni potvrde nespremljenih izmjena: `requestClose` i `gameDraftSnapshot` nisu više u klijentu. Za vrijeme `isLoading` Escape staje na `appModalBusy`, a „Odustani” i gumb za zatvaranje su `disabled`. Klik na backdrop i dalje zove `closeModal`.

## Početna

`/home` bira pozive po ulozi. Svi brojači utakmica koriste isti `GET /basketball-games` bez stranice kad korisnik vidi sve utakmice.

| Ploča | Utakmice | Nalozi | Odsustva | Ostalo |
| --- | --- | --- | --- | --- |
| Admin | sve, bez vlastitih dodjela | prvih 100, „na čekanju” = `Predano` | prvih 100, natpis „Aktivna odsustva” | `GET /users` za broj korisnika |
| Povjerenik | isto | isto | `GET /absence/my`, natpis „Vaša odsustva” | ako ima i terensku ulogu: `my-assignments` za sandučić i vlastiti pokušaji ispita |
| Službena osoba | samo `my-assignments` | vlastiti, „na čekanju” = `Predano` ili `Odbijeno` | vlastita | zadnji ispit kao `score/25`; dva pokušaja se spreme i ne crtaju |

Adminu je „Nadolazeće utakmice” broj s datumom u budućnosti, a „Završene utakmice” broj prošlih u tom istom odgovoru. Popis aktivnosti adminu je pet redova po `createdAt`, pa `date`, pod naslovom „Najnovije utakmice”. Službenoj osobi je „Potvrđene utakmice” broj prihvaćenih koje nisu prošle, a „Vaše utakmice” su tri prošle prihvaćene. Povjerenik vuče istih pet redova kao admin (`summarizeOverviewGames`), ali naslov i prazan tekst ostaju „Vaše utakmice” i „Nemate nedavnih utakmica”.

Natpis na tom popisu je `homeGameStatusText`, ne bedž s popisa utakmica. `Completed` je „Završeno”, `Cancelled` „Otkazano”, `Ongoing` „U tijeku”. `Scheduled` i nepoznat status gledaju datum: „Nadolazi” kad je `gameDateTime` veći ili jednak sada, inače „Završeno”. Klasa je `status-upcoming` ili `status-completed` po istoj granici, ne `status-pending` / `status-accepted` / `status-rejected`. `status-ongoing` ostaje samo kad datum utakmice nije valjan.

Aktivno odsustvo na kartici je `startDate <= sada <= endDate` bez pomaka kraja na 23:59:59. Datum kraja koji API vrati kao ponoć UTC može ispasti s kartice iako modal nominacije taj dan još broji. Vidi [Ispiti, odsustvo i putni nalozi](ispiti-odsustvo-putni.md). Traka se crta samo kad taj niz nije prazan. Adminu je naslov „Trenutna odsustva sudaca” i ispred datuma ide `userName`. Svima ostalima, uključujući povjerenika, naslov je „Vaše trenutno odsustvo” i ime se ne crta. Datum je `hr-HR`; prazan string je „N/A”.

Kartica naloga na dnu vidi se samo adminu (`*ngIf="isAdmin"`). Naslov je „Najnoviji nalozi”. Grana „Vaši nalozi” u istom predlošku ne može iskočiti jer je cijela kartica pod tim uvjetom. Red je `assignmentRole`, pa `travelExpenseGameLabel` (lokalni datum, vrijeme, ekipe), ime i sirovi `state`. Iznos se ne crta. `formatAmount` (`0,00 €`, zarez; prazno ili `NaN` je `0,00 €`) postoji na početnoj i predložak ga ne zove. Klasa je `expenseStatusClass`: `Skica` `status-draft`, `Predano` `status-submitted`, `Potvrđeno` `status-approved`, `Odbijeno` `status-rejected`, ostalo prazan niz. `recentExpenses` se i dalje puni: službenoj osobi tri retka po `updatedAt` ili `createdAt`, pregledu pet po `submittedAt` ili `createdAt`. `recentExamAttempts` (dva najnovija po `completedAt`) isto se spremi i ne crta. Broj „Zadnji rezultat ispita” vidi terenska uloga, fiksno `/25`, a `score` koji fali je 0. Admin ploča ne zove `GET /exams/attempts`, pa admin koji je ujedno sudac, delegat ili kontrolor i dalje vidi `0/25`. Povjerenik s terenskom ulogom pokušaje vuče.

Pad jednog poziva ostavlja ostale brojke i javlja „Neki podaci nisu mogli biti učitani. Molimo pokušajte osvježiti stranicu.” Blok „Pokušaj ponovo” pali se samo kad `loadCurrentUser` padne. Nakon `AuthGuard` `getCurrentUser` obično vrati već učitanog korisnika, pa taj blok rijetko iskoči. Gumb zove samo `loadDashboardData`, ne ponovni `GET /me`. Ako `currentUser` nije postavljen, ploče idu granom službene osobe. Pozdrav je po lokalnom satu: do 12 „Dobro jutro”, do 18 „Dobar dan”, inače „Dobra večer”, pa ime. Bedž je `formatRoleLabel`: imena uloga odvojena zarezom, ili „Korisnik” ako ih nema. Tekst ispod pozdrava je `welcomeMessage`. Admin uvijek dobije „Dobrodošli u administratorski panel. Ovdje možete upravljati svim aspektima sustava.”, i kad ima druge uloge. Inače se spoje mogućnosti koje drži: „dogovarati kalendar natjecanja”, „slati nominacije službenim osobama”, „pratiti svoje utakmice, troškove i ispite”. Jedna: „Ovdje možete …”. Više njih ide zarezom i „i”. Bez ijedne: „Dobrodošli u portal.”

### Brze akcije

| Gumb | Tko ga vidi | Što radi |
| --- | --- | --- |
| Novi putni nalog | svi | isti `expenses-modal` kao na `/expenses` |
| Prijavi odsustvo | nije admin i `canSeeAllGames` nije istina | modal odsustva; uspjeh javlja „Odsustvo je uspješno kreirano!” i ponovo vuče ploču |
| Pokreni ispit | isti uvjet | `POST /exams/generate`, pa odmah `/exams/take/:id`. Ne gleda tekući ispit. Dok poziv traje, `isLoading` sakrije ploču. Tekst je `error.error.error`, inače „Greška prilikom kreiranja ispita. Pokušajte ponovo.” |
| Pregled dokumenata | svi | `/documents` |
| Kreiraj utakmicu | `canManageCalendar` | modal utakmice |
| Dodaj pitanje | samo admin | modal pitanja |

Povjerenik, i kad ima terensku ulogu, nema „Prijavi odsustvo” ni „Pokreni ispit”. To radi sa stranica `/absence` i `/exams`. „Pokreni ispit” na početnoj ne čeka sekundu i ne gleda `expiresAt`, za razliku od gumba na `/exams`.

## Dijalozi

Novi dijalozi trebaju `appModalPanel` (`modal-panel.directive.ts`): fokus ulazi u dijalog, Tab kruži unutra, Escape šalje `dismiss` osim dok je `appModalBusy`, a po zatvaranju fokus se vraća na element koji ga je otvorio. Gumb za zatvaranje treba `aria-label`.

Potvrda bez teksta je `app-confirmation-modal`. Ulazi: `isOpen`, `isBusy`, `confirmationData` (`title`, `message`, opcionalni `details`, `confirmText`, `cancelText`, `confirmButtonClass`, `loadingText`, `data`). Izlazi: `closed` i `confirm` (šalje `data`). Zadani gumb je `btn-danger`. `btn-success` daje `tone-success`, `btn-primary` daje `tone-primary`. Dok je `isBusy`, zatvaranje i potvrda ne rade. Prihvat nominacije, brisanje utakmice i brisanje naloga koriste ovaj dijalog.

`app-reason-modal` zadano ima `minLength` 1 i `maxLength` 500. Nominacija šalje 10. Ako je `minLength` veći od 1, poruka je „Unesite barem N znakova.” Inače je „Unesite napomenu što korisnik treba ispraviti.”

Izlaz za zatvaranje na modalima zove se `closed` (`(closed)` u predlošku). Ime `close` se sudara s DOM događajem. `app-time-absent-modal` i dalje šalje `closeModalEvent`, a modal pitanja `closeModal`.

Escape ne zatvara dijalog dok je fokus na elementu s `aria-expanded="true"`. Slušatelj je na `document` u fazi hvatanja, pa `stopPropagation` na samom polju to ne zaustavlja. Pretraga dvorane (`app-venue-search`) je combobox: strelica pomiče aktivnu stavku, Enter je bira. Dok je lista otvorena, ulaz ima `aria-expanded="true"`, a Escape zove `preventDefault` i `stopPropagation`, sklapa listu i ne zatvara modal. Isti `aria-expanded` obrazac drže izbornici u zaglavlju i mobilni filteri.

Ekrani koji čekaju podatke imaju `role="status"` i `aria-live="polite"` na bloku učitavanja, uključujući prvi zaslon aplikacije.
