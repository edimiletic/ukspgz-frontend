# Sesija i lozinke

`AuthService` je u `src/app/services/login.service.ts`. Token se ne čuva u `localStorage`. Pri startu servisa, prijavi i odjavi briše se zastarjeli ključ `token`.

## Kolačić

Svi HTTP pozivi u pregledniku idu s `withCredentials: true` (`authInterceptor`). Sesiju drži httpOnly kolačić koji postavlja API.

Kad SPA i API nisu na istom hostu, API mora imati točan `CORS_ORIGIN` i `FRONTEND_URL`, te `COOKIE_SECURE=true` i `COOKIE_SAMESITE=none`. Docker build (`environment.docker.ts`) zove `/api`, a nginx to prosljeđuje na `api:3000`, pa je kolačić istog sitea. Detalji pokretanja su u [README](../README.md).

## CSRF

Token je polje `csrfToken` na `AuthService`. Nije u `localStorage`. `setCsrfToken` ignorira prazan string. `clearSession` (odjava, te 401/403 na `GET /me` i 401 u interceptoru) ga briše zajedno s korisnikom.

`authInterceptor` na svaki uspješan `HttpResponse` čita zaglavlje `X-CSRF-Token` i, ako nije prazno, sprema ga. U pregledniku uz to:

- na `POST`, `PUT`, `PATCH` i `DELETE` šalje isto zaglavlje samo ako token već postoji;
- `GET` ga ne šalje. `Authorization` se ne dodaje;
- svaki poziv ide s `withCredentials`.

Grana `!isPlatformBrowser` (interceptor bez kolačića i CSRF zaglavlja, `getCurrentUser` odmah vrati `null`, `logout` preskoči `POST /logout`) živi uz `src/server.ts`. Build je ne uključuje; vidi [Build](../README.md#build). Dok nijedan odgovor nije donio token, upis u pregledniku ide bez njega. Na odvojenom hostu preglednik skriva tuđe zaglavlje odgovora osim ako je `X-CSRF-Token` u `Access-Control-Expose-Headers`. Inače klijent token nikad ne vidi.

## Tijek

| Akcija | Poziv |
| --- | --- |
| Prijava | `POST /login` s `{ username, password }`. Korisničko ime se trim-a. Odgovor `user` se normalizira (`roles`, primarna `role`, `_id`). |
| Obnova | `GET /me`. `AppComponent`, `AuthGuard` i `loadUserData` zovu ovo ako `currentUserValue` još nema korisnika. |
| Odjava | `POST /logout`, zatim `clearSession` (korisnik i CSRF) i odlazak na `/login`. Odjava se dovrši i kad poziv padne. |
| Promjena lozinke | `POST /change-password` s `{ currentPassword, newPassword }`. |
| Nova lozinka s linka | `POST /reset-password` s `{ token, password }`. |

`GET /me` s 401 ili 403 čisti sesiju i ne preusmjerava sam. Interceptor na ostale 401 (osim `/login`, `/reset-password`, `/logout` i `/me`) čisti sesiju i vodi na `/login`.

Ako prijava vrati 429, a tijelo nema `error`, klijent prikazuje: „Previše neuspjelih prijava. Pokušaj ponovo za 15 minuta.” Tekst iz tijela (string ili `error.error`) ima prednost. To nije brojač u pregledniku. Bez statusa i bez tog teksta (backend nije dignut) poruka je „Poslužitelj nije dostupan. Pokreni backend (port 3000) pa pokušaj ponovo.” Inače je „Neispravno korisničko ime ili lozinka”. Obrazac se na poziv gasi i na grešku opet uključuje.

`/login` ne zove `GET /me`. Na `/home` ide samo ako je `currentUserValue` već u memoriji (`isAuthenticated`), i tada nema novog `POST /login`. Hladan ulazak na `/login` s valjanim kolačićem i dalje pokaže obrazac.

### Prvi zaslon

U pregledniku `AppComponent` drži `<router-outlet>` skriven dok traje prvi `GET /me`. Natpis je „Učitavanje…”, `role="status"`. Ako je `currentUserValue` već u memoriji, izlaz se pokaže odmah i poziv se preskače. Uspjeh upiše korisnika i pokaže izlaz; `AuthGuard` tada drugi poziv ne šalje. Greška isto pokaže izlaz. 401 i 403 prije toga zovu `clearSession`, a svaka druga greška korisnika ostavlja praznog. `AuthGuard` onda zove `GET /me` još jednom i na pad ide na `/login`. `loadUserData` (sidebar, kad memorija nema korisnika) na bilo koju grešku zove `clearSession`.

## Pozivnica umjesto upisane lozinke

Admin na `/users` ne šalje lozinku.

- `POST /users` može vratiti `inviteUrl` i `inviteExpiresAt`. Ako stvaranje vrati `inviteUrl`, otvara se dijalog. Klijent ne ispisuje `inviteExpiresAt`.
- `POST /users/:id/password-reset-link` radi novi link za postojećeg korisnika (gumb „Novi link za lozinku”).

Tekst dijaloga „Link za lozinku” kaže da link vrijedi 24 sata, da se vidi samo jednom i da novi link poništava stari. To je copy u predlošku; sat i jednokratnost klijent ne računa. Obrazac korisnika ima isti 24-satni hint.

„Kopiraj link” upisuje URL u međuspremnik (`navigator.clipboard`, a ako padne ili ne postoji, privremeni `textarea` i `document.execCommand('copy')`). Gumb postaje „Kopirano”. U dijalogu ostaje `role="status"`: „Link je kopiran. Zalijepi ga korisniku (npr. WhatsApp).” Isti tekst ide u `showSuccess`. Zatvaranje dijaloga ili novi link gasi `inviteCopied`.

Link otvara `/set-password?token=...`. Stranica traži novu lozinku i potvrdu, pa zove `POST /reset-password`. Pravilo je `passwordPolicyError` u `src/app/utils/password-policy.ts`: najmanje 10 znakova (`PASSWORD_MIN_LENGTH`), barem jedno slovo (`\p{L}`, pa vrijede i hrvatska) i barem jedna znamenka `0-9` (`\d`). Inače je poruka „Lozinka mora imati najmanje 10 znakova, slovo i broj.” Hint na obrascu je kraći: „Najmanje 10 znakova, slovo i broj.” Prazna lozinka pada na isto pravilo. Bez `token` u queryju odmah javlja da link nije važeći. Uspjeh vodi na `/login` nakon 1,5 s. Istek i ostale greške dolaze iz `error.error` ili iste poruke o isteku.

Prijavljeni korisnik mijenja lozinku iz izbornika u zaglavlju („Promijeni lozinku”). Isto pravilo i potvrda. Ako trenutna ili nova lozinka fali, poruka je „Unesi trenutnu i novu lozinku.” i pravilo se ne provjerava. API poruka iz `error.error` zamjenjuje generičku „Promjena lozinke nije uspjela.”

## Obavijesti

Model i ikone su u `src/app/model/notification.model.ts`. `displayNotificationMessage` skida emoji i steže razmake. Ikona `ASSIGNMENT_RESPONSE` gleda tekst: „odbio” je odbijanje, „prihvatio” je prihvat, inače je odgovor. Cilj je `notificationTargetRoute`: `travelExpenseId` vodi na `/expenses/:id` i ima prednost pred `gameId`, koji vodi na `/assigned`. Bez oba id-a klik ostaje na stranici.

Na `!isPlatformBrowser` `NotificationService` ne zove API: popis je `[]`, nepročitanih je 0, a oznake pročitanosti ništa ne mijenjaju. Ta grana ide s istim SSR ulazom koji build ne pokreće.

### Zaglavlje

`HeaderComponent` na učitavanju zove `GET /notifications` i `GET /notifications/unread-count`, pa isto svakih 30 s. Padajući izbornik drži prvih pet iz tog odgovora. Oznaka gumba za čitač ekrana uključuje broj nepročitanih. Klik prvo ide na cilj, pa `PATCH /notifications/:id/read` ako još nije pročitana. „Označi sve” zove `PATCH /notifications/mark-all-read`.

Pad tog `forkJoin` ostavlja već pristigli niz. Broj nepročitanih tada broji lokalno (`!isRead`). Prvi pad ostavlja prazan niz i broj 0.

„Prikaži sve obavijesti” crta se tek kad taj niz ima više od tri stavke i vodi na `/notifications`. Broj nepročitanih se za gumb ne gleda. Izbornik tu rutu nema, pa kraći odgovor ostavlja punu stranicu samo na upisanoj adresi.

Gumb izbornika i gumb obavijesti imaju `aria-expanded`. Dok je `true`, Escape u otvorenom dijalogu ne zatvara dijalog; vidi [Uloge, rute, popis utakmica i nominacije](uloge-i-nominacije.md).

### Stranica `/notifications`

`GET /notifications/all?page&limit=20`, plus `type` i `unread=true` kad su filteri uključeni. Stranica je serverska, prozor ± 2. Stavka „Odgovori na nominacije” (`ASSIGNMENT_RESPONSE`) vidi se adminu i `Povjereniku za službene osobe`.

Klik na nepročitanu prvo zove `PATCH /notifications/:id/read` i na cilj ide tek nakon uspjeha. Već pročitana odmah ide na cilj. Odabir „Označi kao pročitano” šalje `PATCH /notifications/mark-multiple-read` s `{ notificationIds }` samo za nepročitane u odabiru.

„Označi sve kao pročitano” gleda nepročitane na tekućoj stranici. Ako ih na njoj nema, javlja „Nema nepročitanih obavještenja.” i API se ne zove, iako druge stranice mogu imati nepročitane. Kad se pozove, `mark-all-read` označava cijeli sandučić, a klijent lokalno prekriži samo redove koje drži.

Gumb za skupno brisanje u predlošku je zakomentiran. `deleteSelected` i dalje postoji i, da se pozove, javlja da brisanje dolazi u sljedećoj verziji. `DELETE /notifications/:id` je na servisu; stranica ga ne zove.

## Zamke

- Testovi koji su prije stavljali JWT u `localStorage` moraju vratiti korisnika preko `GET /me`. `AppComponent` to već radi.
- Nakon `clearSession` prvi upis nema `X-CSRF-Token` dok neki uspješan odgovor (obično `GET /me` ili prijava) opet ne pošalje zaglavlje.
- Guardovi na `!isPlatformBrowser` vraćaju `true`. `ng serve`, `npm run build` i Docker nginx tu granu ne izvršavaju. Vidi [Build](../README.md#build).
- `@` u tekstu Angular predloška mora biti `&#64;`. Literarni `@` lomi produkcijski build (npr. primjer e-pošte u obrascu korisnika).
