# UHKS nominacije — frontend

Angular 19. API je odvojeni repo (`backend-uhks`).

Lokalni razvoj: `ng serve` na `http://localhost:4200` (API `http://localhost:3000/api` iz `environment.ts`).

Produkcijski build (Railway / statički hosting) koristi `environment.prod.ts` — trenutno `https://uhks-production.up.railway.app/api`.

## Docker

Build ide s `environment.docker.ts` (`apiUrl: '/api'`). Nginx prosljeđuje `/api` na host `api:3000`.

Ako API već radi na računalu:

```bash
docker compose up --build
```

Otvori `http://localhost:8080`. `extra_hosts` mapira `api` na host.

Cijeli stack (Mongo + API + SPA) iz backend foldera, ako je ovaj repo pokraj njega kao `ukspgz-frontend`:

```bash
docker compose --profile fullstack up --build
```

## Produkcija (odvojeni host od API-ja)

Sesijski kolačić je cross-site. Na API-ju mora biti:

- `CORS_ORIGIN` = točan origin ove aplikacije (`https://...`, bez patha)
- `FRONTEND_URL` = isti origin (invite mailovi)
- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=none`
- odgovor mora vratiti `X-CSRF-Token` i izložiti ga pregledniku (`Access-Control-Expose-Headers`)

`withCredentials` je uključen na svim HTTP pozivima u pregledniku. Upisi (`POST`, `PUT`, `PATCH`, `DELETE`) šalju `X-CSRF-Token` tek kad ga je neki uspješan odgovor već donio. Detalj je u [Sesija i lozinke](docs/sesija-i-lozinke.md).

Podnožje prikazuje naziv saveza, tekuću godinu i mailto iz `supportEmail` u `src/app/components/footer/footer.component.ts`.

## Build

`angular.json` gradi samo preglednik (`browser`: `src/main.ts`). Nema `server`, `ssr` ni `outputMode`. `tsconfig.app.json` uključuje samo `src/main.ts`. `src/server.ts`, `src/main.server.ts`, `app.config.server.ts` i `app.routes.server.ts` ostaju izvan tog builda. `npm run serve:ssr:ukspgz-frontend` traži `dist/ukspgz-frontend/server/server.mjs`, koji ove naredbe ne stvore.

| Naredba | Izlaz | API |
| --- | --- | --- |
| `npm start` (`ng serve`) | dev poslužitelj, `http://localhost:4200`, konfiguracija `development` | `environment.ts` → `http://localhost:3000/api` |
| `npm run build` | statički bundle, zadana konfiguracija `production`, mapa `dist/ukspgz-frontend/browser` | `environment.prod.ts` |
| Docker `npm run build -- --configuration=docker` | isti browser izlaz; nginx (`nginx.conf`) ga servira i `/api/` šalje na `api:3000` | `environment.docker.ts` → `/api` |

`index.html` vuče Font Awesome 6.5.0 s cdnjs i Bootstrap 5.3.3 (CSS i JS) s jsDelivr. U repou nema lokalne kopije. Bez tih hostova ikone i Bootstrapov JS ne stignu.

Naslov kartice ostaje `UHKS IS`. Vidi [Naslov kartice](docs/uloge-i-nominacije.md#naslov-kartice).

## Dokumentacija

- [Uloge, rute, korisnici, popis utakmica i nominacije](docs/uloge-i-nominacije.md)
- [Sesija i lozinke](docs/sesija-i-lozinke.md)
- [Ispiti, odsustvo i putni nalozi](docs/ispiti-odsustvo-putni.md)
- [Statistika, katalog i osobe za nominaciju](docs/statistika-katalog-osobe.md)

## Testovi i lint

CI (`.github/workflows/ci.yml`) na `ubuntu-24.04` i Docker build koriste Node 22. CI redom radi `npm ci`, `npm run lint`, `npm run test:ci` i `npm run build`.

```bash
npm run lint
npm run test:ci
npm run build
```

`test:ci` je `ng test --watch=false --browsers=ChromeHeadlessCI`. Launcher je `ChromeHeadless` s `--no-sandbox` i `--disable-gpu` (`karma.conf.js`). `npm test` otvara obični `Chrome` i ostaje u watchu. U Angular predlošku literalni `@` (npr. u primjeru e-pošte) mora biti `&#64;`, inače produkcijski build padne.
