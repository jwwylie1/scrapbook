# Jonayota: architecture and limits

Technical reference for how the site is built, what it stores, and where it breaks.
Written 2026-12-30 against commit `4c9d6d7`, plus the password login and direct photo/video uploads added afterwards. Provider limits were looked up that day and can change.

## Quick answers

| Question | Answer |
|---|---|
| Photos and videos per memory | **200** in total, enforced by the UI and the API |
| Photos and videos per restaurant | **10** in total, enforced the same way |
| Max file size | **10 MB** per photo, **100 MB** per video (Cloudinary Free plan limits). Bigger photos and videos are shrunk in the browser to fit; bigger GIFs are rejected |
| Where photos and videos live | Cloudinary, folder `jonayota`, as the **untouched original**, except photos over 10 MB and videos over 100 MB (`frontend/src/shrink.js`, `shrinkVideo.js`). Photos added before this change were shrunk to 1920×1920 and stay that way |
| Where everything else lives | MongoDB, in two collections: `memories` and `restaurants` |
| Number of memories/restaurants | No limit in code; bounded by database and Cloudinary storage |
| Video | Supported |
| Login | Pick a name, then enter one shared password. The API enforces it |

## Overview

```
Browser ── static files ──> GitHub Pages   https://www.jwylie.dev/scrapbook/
   │
   ├── /api/* ────────────> Express on Render   https://jonayota-backend.onrender.com/api
   │                           ├──> MongoDB      documents, photo URLs
   │                           └──> Cloudinary   deletes only
   ├── uploads ───────────> Cloudinary   direct, after the API signs each one
   ├── photos, videos ────> Cloudinary CDN
   ├── place search ──────> Mapbox Geocoding v5
   └── map tiles ─────────> OpenStreetMap (Leaflet CSS and icons from unpkg)
```

| Part | Stack |
|---|---|
| Frontend | React 18, Create React App (`react-scripts` 5), React Router 6, axios, Leaflet. Plain CSS in `frontend/src/styles/index.css` |
| Backend | Node, Express 4, Mongoose 8, Cloudinary SDK 2 |

There are no automated tests, and the backend has no lockfile, so each Render build can pick up newer dependency versions.

### Phone and desktop layouts

Phones are the base design. Desktop changes are all in the "Desktop only" block at the end of `index.css`, which applies at 900px wide and 500px tall or more. The height check keeps large phones held sideways on the phone layout. Put desktop tweaks in that block so phones aren't affected.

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
| `photos` | `[{ url, publicId, resourceType, format, width, height, bytes }]` | Photos or videos (`resourceType` is `image` or `video`). Older entries have only `url` and `publicId`. Limits are enforced in the routes |
| `coverIndex` | Number | Default 0. Position of the cover in `photos`. Chosen in the edit form and saved at once, except for photos not uploaded yet, which wait for Save Changes. The API adjusts it when photos are deleted |
| `locations` | `[{ place, city, state, country, lat, lng }]` | A list with no maximum; every field is optional. Order matters: cards show the first, then `+N`. `place` is free text for a venue or spot; the rest come from Mapbox and can be edited |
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
| `photos` | `[{ url, publicId, resourceType, format, width, height, bytes }]` | Photos or videos (`resourceType` is `image` or `video`). Older entries have only `url` and `publicId`. Limits are enforced in the routes |
| `visitedBy` | String | `Both` (default), `Jonathan` or `Panayiota` |
| `addedBy` | String | Required: `Jonathan` or `Panayiota` |
| `createdAt`, `updatedAt` | Date | Automatic |
| `overallScore` | Virtual | Computed, never stored |

**Overall score:** taste 35%, vibe 30%, service 17.5%, value 17.5%. Missing ratings are dropped and the remaining weights rescaled. Without a taste rating there is no score. The formula is duplicated in `Restaurant.js` and `RestaurantJournal.jsx`, so change both.

**Locations:** memories used to store a single `location`. `backend/scripts/migrate-locations.js` converts them (`npm run migrate:locations`); the site itself only understands `locations`. Restaurants still have one `location`.

**Map pins:** memories at exactly the same lat/lng share one numbered pin (`MapView.jsx`). Searching for a city gives its center point; searching for a street address gives that exact spot.

**Dates:** `date` and `dateVisited` are calendar days stored as midnight UTC. Always display them with `formatDay` in `frontend/src/dates.js`; local time would show the day before in the US.

## API

All paths are under `/api`. Everything under `/memories` and `/restaurants` requires `Authorization: Bearer <token>`. Bodies are JSON. In create and update, `photos` is a list of finished Cloudinary uploads: `{ publicId, version, format, resourceType, width, height, bytes, addedBy }`.

| Method and path | Notes |
|---|---|
| `GET /health` | Returns `{ ok: true }`. Public |
| `POST /login` | JSON `{ password }`; returns `{ token }`. Public. 20 wrong attempts per 15 minutes across all visitors |
| `POST /uploads/sign` | Requires login. Returns the URL and signed fields for one upload, valid for an hour |
| `GET /memories` | Optional exact-match `country`, `state`, `city`, `place`; a memory matches if any of its locations does. Sorted by newest `date` |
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

## Photos and videos

The code is in `backend/src/media.js`, `frontend/src/media.js` and `frontend/src/components/Media.jsx`.

1. The browser checks file sizes and lists any GIF that is too large.
2. On save, photos over 10 MB are shrunk one at a time: PNG, BMP and TIFF are first re-encoded losslessly, then anything still too big becomes a JPEG at the highest quality that fits, scaled down only if needed. EXIF data (date taken, GPS) is lost. Videos over 100 MB are copied into a clean MP4 if that alone makes them fit; otherwise they are re-encoded at full length as H.264, at the bitrate that fits, with a smaller picture when the bitrate is low. This uses the device's own encoder through [Mediabunny](https://mediabunny.dev). It uploads three files at a time straight to Cloudinary. The API signs each upload, but the file never passes through Render.
3. It then saves the memory with the upload details. The API builds the stored URL itself.
4. If an upload fails, saving again sends only the files that didn't finish.

Cloudinary stores each file unchanged. Smaller versions are made by adding options to its URL:

| Version | Used for |
|---|---|
| `medium` (fits 1000×1000) | Cards, carousels, map, video stills |
| `large` (fits 2048×2048) | The viewer |
| Full size | "View full size". HEIC is converted to JPEG at full resolution |
| Stored file | "Download original", and video playback |

If a browser reports that it can't play a video, the viewer tries an H.264 copy. Cloudinary Free can't convert videos over 40 MB, so those get no still image or converted copy.

A memory's cover is the photo or video at `coverIndex`. If that is a video too large for a still, the first photo is used. A restaurant's cover is always its first photo, or a video still if it has none. Items can't be reordered or captioned.

## Limits

### Set by our code

| Limit | Value | Where |
|---|---|---|
| Items per memory | 200 | `routes/memories.js` and `frontend/src/media.js` |
| Items per restaurant | 10 | `routes/restaurants.js` and `frontend/src/media.js` |
| File size | 10 MB photo, 100 MB video | `frontend/src/media.js`; Cloudinary also enforces its own |
| Users | 2 fixed names | Enums in both models, plus the frontend |
| Allowed browser origins | localhost:3000, jwylie.dev (with and without www), jwwylie1.github.io | `server.js` |
| Map search | Cities and addresses only (Mapbox removed venues from this API). Starts at 2 characters, 350 ms debounce, 6 results | `LocationSearch.jsx` |

Library and database defaults also apply: JSON bodies are capped at 1 MB (`server.js`), and a MongoDB document at 16 MB.

### Set by the providers

**These assume free plans.** The repo doesn't record which plans are in use, so check each dashboard.

| Provider | Free-plan limit | Effect here |
|---|---|---|
| [Cloudinary](https://cloudinary.com/pricing.md) | 10 MB per image, 100 MB per video; [25 credits/month](https://cloudinary.com/documentation/billing_and_plans), where 1 credit = 1 GB storage, 1 GB image bandwidth, or 1,000 transformations | Storage, viewing and conversions share one allowance. Roughly 4,000 originals at 4 MB uses 16 of the 25 credits; video uses it up much faster |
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

Found by reading the code; not all have been reproduced.

### Security and data safety

1. **Login is deliberately simple.** One shared password (`middleware/auth.js`). The token doesn't expire; changing `SITE_PASSWORD` or `CLOUDINARY_API_SECRET` signs everyone out. The API trusts the chosen name, and Cloudinary photo URLs open without login for anyone who has the link.
2. **Originals keep their metadata**, which can include GPS location. Anyone with a photo's direct link could read it.
3. **Files can be orphaned in Cloudinary.** Uploads finish before the memory is saved, so cancelling after a failed save leaves them behind. Failures while deleting a whole memory or restaurant are also ignored.
4. **Cloudinary is the only copy the site keeps.** Keep the originals somewhere else too.

### Bugs

5. **Editing a restaurant's location keeps the old coordinates.** The form sends `lat`/`lng`, but `PUT /restaurants/:id` ignores them.
6. **Some values can't be cleared.** A restaurant's rating or visit date survives being cleared in the edit form.
7. **Some failures are silent.** Upload and save errors are shown, but failures to load, comment or delete a whole entry aren't.

## Changing common limits

- **Item count:** change `MAX_MEDIA` in the route file and the matching constant in `frontend/src/media.js`.
- **File size:** change the constants in `frontend/src/media.js`. Going higher needs a paid Cloudinary plan, and files over 100 MB also need chunked uploads.
- **Display size:** change `SIZES` in `frontend/src/media.js`. Applies to every photo, and originals aren't affected.
- **People:** update the enums in both models, `LoginPage.jsx`, and the `visitedBy` filters in `routes/restaurants.js` and `RestaurantJournal.jsx`.
