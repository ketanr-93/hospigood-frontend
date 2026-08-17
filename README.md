# HospiGood Frontend

React 19 + Vite 7 + Tailwind CSS v4 admin web app for the HospiGood multi-tenant clinic/EMR system.
Talks to `hospigood-backend`'s REST API (`/api/v1`).

## Run locally

```bash
npm install
cp .env.example .env   # VITE_API_BASE_URL defaults to http://localhost:4000/api/v1
npm run dev
```

Open `http://localhost:5173`. The backend must already be running (see `hospigood-backend/README.md`).

## Demo login

Clinic code `HG001`, user code `HG001-DOC` (or `-ADMIN` / `-NURSE` / `-DESK`), password `Passw0rd!`.

## Tests

```bash
npm test
npm run lint
npm run build
```

## Docker

```bash
docker build -t hospigood-frontend --build-arg VITE_API_BASE_URL=http://localhost:4000/api/v1 .
docker run -p 8080:80 hospigood-frontend
```
