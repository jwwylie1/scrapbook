# Jonayota: architecture and limits

Technical reference for how the site is built, what it stores, and where it breaks.
Written 2026-12-30 against commit `4c9d6d7`, plus the password login added afterwards. Provider limits were looked up that day and can change.

## Quick answers

| Question | Answer |
|---|---|
| Photos per memory | **20**. The UI enforces the total; the API only enforces 20 *per request* |
| Photos per restaurant | **10**, enforced the same way |
| Max size per photo | **20 MB** in our code, but Cloudinary's Free plan rejects images over **10 MB** |
| Where photos live | Cloudinary, folder `jonayota`, shrunk to fit 1920×1920. Originals are not kept |
| Where everything else lives | MongoDB, in two collections: `memories` and `restaurants` |
| Number of memories/restaurants | No limit in code; bounded by database and Cloudinary storage |
| Video | Not supported (uploads are sent as `resource_type: 'image'`) |
| Login | Pick a name, then enter one shared password. The API enforces it |

## Overview

```
Browser ── static files ──> GitHub Pages   https://www.jwylie.dev/scrapbook/
   │
   ├── /api/* ────────────> Express on Render   https://jonayota-backend.onrender.com/api
   │                           ├──> MongoDB      documents, photo URLs
   │                           └──> Cloudinary   photo uploads and deletes
   ├── images ────────────> Cloudinary CDN
   ├── place search ──────> Mapbox Geocoding v5
   └── map tiles ─────────> OpenStreetMap (Leaflet CSS and icons from unpkg)
```

| Part | Stack |
|---|---|
| Frontend | React 18, Create React App (`react-scripts` 5), React Router 6, axios, Leaflet. Plain CSS in `frontend/src/styles/index.css` |
| Backend | Node, Express 4, Mongoose 8, Multer 1.4, Cloudinary SDK 2 |

There are no automated tests, and the backend has no lockfile, so each Render build can pick up newer dependency versions.

### Pages

Routing uses `HashRouter` (URLs look like `/scrapbook/#/memories`), so GitHub Pages needs no rewrite rules.

| Route | File in `frontend/src/pages/` | Purpose |
|---|---|---|
| (not signed in) | `LoginPage.jsx` | Choose Jonathan or Panayiota, then enter the password |
| `/` | `HomePage.jsx` | Days together, country/state/city/restaurant counts. The anniversary is hardcoded |
| `/memories` | `MemoryJournal.jsx` | List, filters, map, create form |
| `/memories/:id` | `MemoryDetail.jsx` | Photos, comments, edit, delete |
| `/restaurants` | `RestaurantJournal.jsx` | "Eats": list, search, sort, add, edit, delete |

## Data model

Schemas are in `backend/src/models/`. MongoDB adds `_id` to each document and to each photo, comment and ratings subdocument. Only the default `_id` index exists.

### Memory

| Field | Type | Rules |
|---|---|---|
| `title` | String | Required |
| `date` | Date | Required |
| `photos` | `[{ url, publicId }]` | No maximum in the schema |
| `location` | `{ city, state, country, lat, lng }` | All optional |
| `comments` | `[{ author, text, createdAt }]` | `author` (Jonathan or Panayiota) and `text` required |
| `createdBy` | String | Required: `Jonathan` or `Panayiota` |
| `createdAt`, `updatedAt` | Date | Automatic |

### Restaurant

| Field | Type | Rules |
|---|---|---|
| `name` | String | Required |
| `cuisine` | String | Free text in the API; the UI offers 17 fixed options |
| `location` | `{ city, state, country, address, lat, lng }` | All optional. The UI never sends `address` |
| `dateVisited` | Date | Optional; shown as "First visited" |
| `timesVisited` | Number | Default 1 |
| `ratings` | `{ taste, value, vibe, service }` | Each optional, 1–10. The UI uses 0.5 steps |
| `notes` | String | Optional |
| `photos` | `[{ url, publicId }]` | No maximum in the schema |
| `visitedBy` | String | `Both` (default), `Jonathan` or `Panayiota` |
| `addedBy` | String | Required: `Jonathan` or `Panayiota` |
| `createdAt`, `updatedAt` | Date | Automatic |
| `overallScore` | Virtual | Computed, never stored |

**Overall score:** taste 35%, vibe 30%, service 17.5%, value 17.5%. Missing ratings are dropped and the remaining weights rescaled. Without a taste rating there is no score. The formula is duplicated in `Restaurant.js` and `RestaurantJournal.jsx`, so change both.

## API

All paths are under `/api`. Everything under `/memories` and `/restaurants` requires `Authorization: Bearer <token>`. Create and update take `multipart/form-data`, with files in the `photos` field.

| Method and path | Notes |
|---|---|
| `GET /health` | Returns `{ ok: true }`. Public |
| `POST /login` | JSON `{ password }`; returns `{ token }`. Public. 20 wrong attempts per 15 minutes across all visitors |
| `GET /memories` | Optional exact-match `country`, `state`, `city`. Sorted by newest `date` |
| `GET /memories/stats` | Counts and lists of distinct places |
| `POST /memories` | Create |
| `PUT /memories/:id` | Update; new photos are **appended** |
| `DELETE /memories/:id` | Also deletes its photos from Cloudinary |
| `DELETE /memories/:id/photos/:publicId` | `publicId` must be URL-encoded |
| `POST /memories/:id/comments` | JSON `{ author, text }`. Comments can't be edited or deleted |
| `GET /restaurants` | Optional `visitedBy`. Filtering by a person also includes `Both`. Sorted by newest `createdAt` |
| `GET /restaurants/count` | Returns `{ count }` |
| `POST /restaurants` | Create |
| `PUT /restaurants/:id` | Update; new photos are appended |
| `DELETE /restaurants/:id` | Also deletes its photos |
| `DELETE /restaurants/:id/photos/:publicId` | As for memories |

There is no `GET /memories/:id`; the detail page downloads every memory and picks one. Lists aren't paginated.

## Photo upload path

1. The browser sends original files to the API without resizing.
2. Multer holds **every file in the request in RAM** (`backend/src/middleware/upload.js`).
3. All files upload to Cloudinary in parallel, where they are limited to 1920×1920 with automatic quality before being stored.
4. MongoDB stores only `{ url, publicId }`.

The first photo is always the cover. Photos can't be reordered or captioned.

## Limits

### Set by our code

| Limit | Value | Where |
|---|---|---|
| Photos per memory request | 20 | `routes/memories.js`, plus UI checks in `MemoryJournal.jsx` and `MemoryDetail.jsx` |
| Photos per restaurant request | 10 | `routes/restaurants.js`, plus UI checks in `RestaurantJournal.jsx` |
| File size | 20 MB | `middleware/upload.js` |
| Stored photo dimensions | 1920×1920 | `middleware/upload.js` |
| Users | 2 fixed names | Enums in both models, plus the frontend |
| Allowed browser origins | localhost:3000, jwylie.dev (with and without www), jwwylie1.github.io | `server.js` |
| Place search | Starts at 2 characters, 350 ms debounce, 6 results | `LocationSearch.jsx` |

Library and database defaults also apply: JSON bodies are capped at 100 KB (comments), multipart text fields at 1 MB (notes), and a MongoDB document at 16 MB.

### Set by the providers

**These assume free plans.** The repo doesn't record which plans are in use, so check each dashboard.

| Provider | Free-plan limit | Effect here |
|---|---|---|
| [Cloudinary](https://cloudinary.com/pricing.md) | 10 MB per image; [25 credits/month](https://cloudinary.com/documentation/billing_and_plans), where 1 credit = 1 GB storage, 1 GB image bandwidth, or 1,000 transformations | Storage and viewing share one allowance |
| [Render](https://render.com/docs/free) | 512 MB RAM; sleeps after 15 idle minutes; 750 hours/month | First visit after idle can take up to about a minute |
| [MongoDB Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | 0.5 GB including indexes; pauses after 30 days without connections; backups only as a private preview | Ample space for text. **Don't assume backups exist** |
| [Mapbox](https://www.mapbox.com/pricing/) | 100,000 geocoding requests/month | Far above two-person use |

Mapbox's default "temporary" geocoding mode [does not permit storing coordinates](https://docs.mapbox.com/help/dive-deeper/understand-temporary-vs-permanent-geocoding/). This app stores `lat`/`lng` from that mode; permanent mode is billed separately.

## Deployment and configuration

- **Frontend:** `.github/workflows/deploy-pages.yml` builds and deploys on pushes to `main` that touch `frontend/` or the workflows.
- **Backend:** Render, root directory `backend`, `npm install` then `npm start`.
- **Name mismatch:** `render.yaml` calls the service `jonayota-api`, but the live service is `jonayota-backend`. `jonayota-api.onrender.com` returned 404 when checked, so the running service may not be managed by that file.

| Variable | Used by | Set in |
|---|---|---|
| `MONGODB_URI` | Backend | Render dashboard, `backend/.env` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Backend | Render dashboard, `backend/.env` |
| `SITE_PASSWORD` | Backend; it won't start without this | Render dashboard, `backend/.env` |
| `PORT` | Backend | Optional; defaults to 5000 |
| `REACT_APP_API_URL` | Frontend | `.env.development`, `.env.production` |
| `REACT_APP_MAPBOX_TOKEN` | Frontend | GitHub secret `MAPBOX_TOKEN`, `frontend/.env.local` |

`REACT_APP_*` values are baked into the public JavaScript. The Mapbox token is therefore visible to visitors and should be URL-restricted in Mapbox.

## Known issues

Found by reading the code; only the date issue was reproduced (by running the same date conversion).

### Security and data safety

1. **Login is deliberately simple.** One shared password (`middleware/auth.js`). The token doesn't expire; changing `SITE_PASSWORD` or `CLOUDINARY_API_SECRET` signs everyone out. The API trusts the chosen name, and Cloudinary photo URLs open without login for anyone who has the link.
2. **Large uploads may crash the server.** 20 photos × 20 MB is 400 MB of buffers, close to all of a 512 MB instance.
3. **Photos can be orphaned in Cloudinary.** Files upload before the document is validated and saved, so a failure there leaves them behind. Some delete failures are also ignored.

### Bugs

4. **Dates show one day early in US time zones.** Dates are saved as midnight UTC and displayed in local time: a memory dated March 22 shows as March 21.
5. **Editing a restaurant's location keeps the old coordinates.** The form sends `lat`/`lng`, but `PUT /restaurants/:id` ignores them.
6. **Some values can't be cleared.** A restaurant's rating or visit date, and a memory's coordinates, survive being cleared in the edit form.
7. **"Clear" on memory filters reloads with the old filter.** `loadAll()` runs before the state change takes effect.
8. **Failures are silent.** Save and load errors show no message. Validation errors return HTTP 500 rather than 400.

## Changing common limits

- **Photo count:** change `upload.array('photos', N)` in both the POST and PUT routes, and every matching `20` or `10` in the page components. For a true cap, also check `photos.length` in PUT.
- **File size:** change `fileSize` in `upload.js`. Going past 10 MB also needs a paid Cloudinary plan or resizing in the browser first.
- **Photo resolution:** change `transformation` in `upload.js`. This affects new uploads only.
- **People:** update the enums in both models, `LoginPage.jsx`, and the `visitedBy` filters in `routes/restaurants.js` and `RestaurantJournal.jsx`.
