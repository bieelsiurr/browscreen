# browscreen.app

Next.js (App Router), TypeScript, Tailwind, Motion and react-icons, in Spanish and English. Accounts are optional and only used for the custom link.

```powershell
npm ci
npm run dev      # http://localhost:3000. No configuration needed: local database in .data and sign-in links on screen
npm run build
npm run lint
npm run types
```

Every setting is explained in [.env.example](.env.example). With a real PostgreSQL database, run `npm run db:migrate`. The key that signs the link proof of each PC is created with `node scripts/clave-licencias.mjs --nueva`. It goes in `LICENSE_PRIVATE_KEY`, never in Git, and its public half in `windows/app/license.json`.

| Path | What it is |
| --- | --- |
| `src/app/[locale]/(site)` | Public pages and guides |
| `src/app/[locale]/(account)` | Sign in, connect a PC, account and admin |
| `src/server` | Database, accounts, links, reports and own statistics without cookies |
| `src/i18n` | Texts. `es.ts` defines the shape and `en.ts` must match it |
| `public/idiomas` | Languages that the app downloads |
| `pruebas` | Tests. They need the browsers of [tests](../tests/README.md) |

If you publish your own copy, change the name, the contact addresses in `src/config/site.ts` and the legal pages, which describe browscreen.app.
