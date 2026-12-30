# Jonayota

- `frontend/` — React app (Create React App). Deployed to GitHub Pages at https://www.jwylie.dev/scrapbook/ by `.github/workflows/deploy-pages.yml` on every push to `main` that touches `frontend/`.
- `backend/` — Express + MongoDB API. Deployed to Render (`render.yaml`, root dir `backend`).

## Local development

```sh
cd backend && npm install && cp .env.example .env  # fill in values
npm run dev

cd frontend && npm install
npm start
```
