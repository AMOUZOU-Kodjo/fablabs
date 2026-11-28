# Fablabs Backend (V1)

Backend Node.js/Express/JavaScript ESM/PostgreSQL pour Archives des FabLabs au Togo.

## Setup

```bash
cd backend
cp .env.example .env
# set DATABASE_URL and SESSION_COOKIE_SECRET
npm install
npm run migrate
npm run seed:dev   # optional dev superadmin
npm run dev
```

## Scripts

- `npm run dev` - start with watch
- `npm start` - start
- `npm run migrate` - apply SQL migrations
- `npm run seed:dev` - create dev superadmin
- `npm run lint` - syntax check (`node --check`)
- `npm test` - node test runner

## API

- Base: `/api/v1`
- Health: `/health`, `/ready`
- Auth: `/api/v1/auth/*` (session cookie + CSRF double-submit)
- Contract reference: `../docs/cadrage/API_CONTRACT_V1.md`

## Notes

- `.env.example` contains placeholder `DATABASE_URL`; do not commit real secrets.
- Files upload endpoints currently create DB intents/records; R2/Cloudinary real presign/verify and workers need production wiring.
- Many contract routes are implemented with baseline behavior; full policy/idempotency/workers/tests should be hardened before production.
