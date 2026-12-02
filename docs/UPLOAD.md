# Sending /qeyd/ recordings and /rey/ answers to the team (upload service)

**Status (2026-12-03): built and tested against the Firestore emulator and a local fake bucket. Not deployed.
Production stays off until the legal check of the consent texts is done; the team lead decides when to switch it on (§8.9).**

Until now `/qeyd/` and `/rey/` only download a file (ZIP, CSV) that the contributor hands over. This adds an opt-in
**Göndər** (Send) step: a small Node service on Cloud Run, a private Cloud Storage bucket for the files and Firestore
for the records. The site stays on Vercel. Rules and consent drafts come from [COMMUNITY.md](COMMUNITY.md) (session
18); where it assumed Supabase, Google Cloud is the decided backend.

Contents: [1 Principles](#1-principles) · [2 Flow](#2-flow) · [3 API](#3-api) · [4 Storage and records](#4-storage-and-records)
· [5 Limits](#5-limits) · [6 Bot protection](#6-bot-protection) · [7 Browser side](#7-browser-side) ·
[8 Deployment](#8-deployment-google-cloud) · [9 Local development and tests](#9-local-development-and-tests) ·
[10 Room for corrections](#10-room-for-post-v1corrections-session-20) · [11 Open points](#11-open-points)

## 1. Principles

- **Off by default.** The Send UI exists only in a build with `VITE_UPLOAD_API` set. Without it the upload code is not
  in the bundle at all (checked: no upload module, no request to another host, same results as `main` in
  `tools/e2e_upload.mjs`).
- **Nothing leaves the device before the person presses Göndər.** Recording, rating and downloading work as before.
  After Göndər, each finished recording (or saved answer) is sent in the background until the person presses
  **Dayandır** (Stop). The ZIP and CSV downloads stay.
- **No names.** A contributor is known only by the code they choose (1–12 letters, digits, `_`, `-`) and a random
  128-bit **contributor key** the browser keeps and never shows. Two people who pick the same code stay apart. No name,
  e-mail, phone number, IP address or device fingerprint is stored. The service never logs IPs or bodies.
- **Every record carries its consent version** (`qeyd-2`, `rey-1`); the consent log stores when the person agreed.
- **Never linked to /icma/ signups.** Different provider (Supabase vs Google Cloud), no shared field, nothing from the
  signup form is sent. Recommended: a Google Cloud project used only for this (§8.1).
- **Deletion with a delete code.** The first send shows a 16-character delete code once (`XXXX-XXXX-XXXX-XXXX`). The
  server keeps only its SHA-256 hash. With the code, "Göndərdiklərimi sil" deletes every file and answer under that
  contributor key at once.
- **Large files never pass through Cloud Run**: the service returns a short-lived V4 signed URL and the browser PUTs the
  file straight to the private bucket.

## 2. Flow

```
browser (/qeyd/, /rey/)                    Cloud Run: chevir-upload                 GCS bucket (private)   Firestore
───────────────────────                    ────────────────────────                 ────────────────────   ─────────
press Göndər ── POST /v1/consent ────────▶ reCAPTCHA check (new key only)
                {code, version, ...}       create contributor + consent log ─────────────────────────────▶ contributors, consents
             ◀── {contributor, delete_token}  (token stored as hash only)
show delete code once
for each finished recording:
  build ZIP (points + consent.json)
  POST /v1/uploads ──────────────────────▶ check key, consent version, sizes, limits
  {bytes, sha256, video?}                  create upload record (status "new") ──────────────────────────▶ uploads
             ◀── {zip: signed PUT URL, video: signed PUT URL | null}
  PUT ZIP ──────────────────────────────────────────────────────────────────────▶ contrib/<day>/<code>/<id>.zip
  PUT video (only if agreed) ───────────────────────────────────────────────────▶ contrib/<day>/<code>/<id>.webm
/rey/: POST /v1/reviews {rows} ──────────▶ upsert one record per (key, release, item) ─────────────────────▶ reviews
"Göndərdiklərimi sil": POST /v1/delete ──▶ delete objects, mark records "deleted" ──▶ (objects removed)   status "deleted"

intake script (team lead's PC, another session) reads Firestore "new" → downloads → checks → "passed" / "failed"
```

## 3. API

Base URL: the Cloud Run service URL (or a custom domain, §8.6). JSON in and out. Every POST needs
`Content-Type: application/json` (this also makes browsers send a CORS preflight). Errors are
`{"error": "<code>", "message": "...", ...}` with the HTTP status below. Responses carry `Cache-Control: no-store`.

**CORS**: `https://chevirapp.com`, `https://www.chevirapp.com`, the Vercel previews of this project
(`https://chevir-site-…-guen.vercel.app`) and `http://localhost:*` / `http://127.0.0.1:*`. A request whose `Origin`
is not allowed gets `403 origin`. Requests without `Origin` (curl, scripts) are not CORS requests and are allowed;
CORS is not the security boundary (the contributor key, the bot check and the limits are).

| Method, path | Body | Success | Errors |
|---|---|---|---|
| `GET /v1/health` | | `200 {ok, version, consent_versions, limits}` | |
| `POST /v1/consent` | see below | `201 {contributor, delete_token, consent_id}` (new key) or `200 {contributor, consent_id}` (existing key) | `400 invalid`, `403 bot_check`, `404 unknown_contributor`, `409 code_mismatch`, `410 deleted`, `422 consent_version`, `429 rate_limited` / `code_limit` |
| `POST /v1/uploads` | see below | `200 {upload_id, done, zip, video, expires}` | `400`, `403 no_video_consent`, `404`, `409 consent_outdated` / `code_mismatch`, `410 deleted`, `413 too_large` / `too_long`, `429 daily_limit` / `rate_limited` |
| `POST /v1/reviews` | see below | `200 {saved, unchanged}` | `400`, `404`, `409 consent_outdated`, `410`, `413 too_many_rows`, `429` |
| `POST /v1/delete` | `{code, delete_token}` | `200 {deleted: {clips, videos, reviews}, already}` | `400 invalid`, `404 not_found`, `429 rate_limited` |

### POST /v1/consent

```json
{ "code": "P01", "version": "qeyd-2", "has_video_consent": false, "created": "2026-12-03T09:59:00.000Z",
  "lang": "az", "bot_token": "<reCAPTCHA token>" }
```

- `version` must be in `CONSENT_VERSIONS` (default `qeyd-2,rey-1`); its prefix is the kind (`qeyd`, `rey`, later
  `corr`). `has_video_consent` only for `qeyd-*`. `created` is when the person ticked "I agree" (browser time; the server
  also stores its own time).
- **New key** (no `contributor` in the body): needs a passing bot check, creates a contributor and returns the delete
  code once.
- **Existing key** (`"contributor": "<key>"`, same `code`): adds or replaces that kind's consent, no bot check, no new
  delete code. This is how one delete code covers both /qeyd/ and /rey/ when the same code is used in one browser, and
  how a changed video choice is recorded.

### POST /v1/uploads

```json
{ "contributor": "<key>", "code": "P01", "kind": "clip", "prompt_id": "n01", "take": 1,
  "recorded": "2026-12-03T10:00:00.123Z", "consent_version": "qeyd-2", "duration_ms": 3100,
  "bytes": 123456, "sha256": "<hex of the ZIP>",
  "has_video": true, "video": { "bytes": 987654, "sha256": "<hex>", "type": "video/webm" } }
```

- The server checks: the key exists, is active and belongs to `code`; `consent_version` is the key's current qeyd
  consent and still accepted; `has_video` only with video consent; sizes and duration (§5); the daily limit.
- `upload_id` (the record id and file name) is `<prompt_id>-<13 base32>`, a hash of key, prompt, take and `recorded`.
  The same recording always gets the same id, so retries never create duplicates, and two people with the same code
  never collide.
- Response: `zip` and `video` are `{url, method: "PUT", headers}` or `null` when that file is already in the bucket.
  `done: true` means nothing is left to upload (both files are there, or the team has already pulled the record). The
  browser must send exactly the given `headers` (`Content-Type` and `x-goog-content-length-range: N,N`, both part of
  the signature: a file of another size or type is rejected by the bucket). URLs expire after `SIGNED_URL_TTL_S`
  (default 10 min); a retry simply asks again.

### POST /v1/reviews

```json
{ "contributor": "<key>", "code": "R1", "consent_version": "rey-1",
  "rows": [ { "release": "2026-11-09 cc1612c", "reviewer": "R1", "item": "t01", "direction": "t2s",
              "source": "…", "text": "…", "signs": "", "answer": "…", "comprehension": 4, "naturalness": 3,
              "adequacy": null, "fluency": null, "correction": "", "comment": "", "plays": 2, "seconds": 31,
              "saved": "2026-12-03T10:05:00.000Z" } ] }
```

Rows have exactly the columns of the /rey/ CSV (`src/rey/main.js` `COLUMNS`), and the browser sends the same rows the
CSV would contain (touched items only). `reviewer` must equal `code`. Ratings are 1–5 or null; text fields at most
4,000 characters. One record per contributor key + release + item: a row whose `saved` differs from the stored one
replaces it (status back to `new`); an unchanged row is skipped.

### POST /v1/delete

`{"code": "P01", "delete_token": "ABCD-EFGH-JKLM-NPQR"}` (case, spaces and dashes are ignored). Finds the contributor
key(s) with this code and delete-code hash, then: deletes every object of every upload, sets uploads to `deleted`,
replaces reviews with a tombstone (the answer, correction and comment texts are removed), marks consents `withdrawn`,
sets the contributor to `deleted`. A second call returns `already: true`. If it fails half way the contributor stays
`deleting` and the same call can be repeated. Delete never needs the bot check, so it works even if Google's script is
blocked.

## 4. Storage and records

### 4.1 Bucket

One private bucket (uniform bucket-level access, public access prevention enforced, no public URLs ever):

```
contrib/<yyyy-mm-dd>/<code>/<upload_id>.zip    points of one recording
contrib/<yyyy-mm-dd>/<code>/<upload_id>.webm   its video (.mp4 on Safari), only if the person ticked "send the video too"
```

- `<yyyy-mm-dd>` is the UTC day of the first upload request; `<code>` is the contributor's code exactly as typed (it
  may contain Azerbaijani letters, e.g. `Ə1`: object names are UTF-8).
- **The ZIP** has the same files as the ZIP /qeyd/ downloads, for one recording:
  - `consent.json`: the consent record on the device (`{code, version: "qeyd-2", text, video, sendVideo, at}`; `text`
    is the exact consent text shown, `video` = video kept on the device, `sendVideo` = video sent; may contain
    `previous` with the earlier v1 record);
  - `clips/<prompt_id>_t<take>.json`: format `chevir-qeyd-1` (`src/qeyd/main.js` `clipJson`): details (prompt, text,
    group, kind, split, take, hand, camera, created, size, fps, durationMs, quality, T) and the points (`t`, `hand`
    126, `hand_world` 126, `pose` 27, `pose_world` 27, `face` 204, `blend` 52 per frame, 5 decimals, `null` = not seen).
  - Entries are DEFLATE-compressed (STORE in browsers without `CompressionStream('deflate-raw')`); any unzip reads
    both. The record's `zip.sha256` is the SHA-256 of the whole ZIP file.
- The video is the recorder's own file (WebM VP9/VP8 or MP4, 2.5 Mbit/s, up to 1280×720), never re-encoded.

### 4.2 Firestore

Database `(default)` (or `FIRESTORE_DATABASE`) in Native mode. Times are Firestore timestamps unless noted as ISO
strings (browser time).

**`contributors/{contributor key}`**

| Field | |
|---|---|
| `code` | the chosen code |
| `delete_hash` | `sha256("chevir-delete:" + normalized delete code)`, hex |
| `status` | `active` → `deleting` → `deleted` |
| `created`, `deleted_at` | |
| `consent` | `{qeyd: {version, has_video_consent, agreed (ISO), received}, rey: {...}}` (emptied on delete) |
| `usage` | `{day, clips, bytes, review_rows}`: today's counters for the daily limits |

**`consents/{random id}`**: append-only log, one document per POST /v1/consent: `contributor, code, kind, version,
has_video_consent, agreed (ISO), received, lang, app, withdrawn` (set on delete).

**`uploads/{upload_id}`**

| Field | |
|---|---|
| `contributor`, `code` | |
| `kind` | `clip` |
| `prompt_id`, `take`, `recorded` (ISO), `duration_ms` | |
| `consent_version` | e.g. `qeyd-2` |
| `has_video` | |
| `zip` | `{path, bytes, sha256}` |
| `video` | `{path, bytes, sha256, type}` or null |
| `status` | see below |
| `created`, `updated` | |
| set by the intake script | `pulled_at`, `checked_at`, `reason` (for `failed`), `purged_at` (local copies removed after a delete) |
| `deleted_at` | |

**`reviews/{rv-<hash of key, release, item>}`**: the CSV columns (`release, reviewer, item, direction, source, text,
signs, answer, comprehension, naturalness, adequacy, fluency, correction, comment, plays, seconds, saved`) plus
`contributor, code, consent_version, status, created, updated`. After a delete only `contributor, code, release, item,
status, created, updated, deleted_at` remain.

**`codes/code_<code>`**: `{day, new_contributors}`, the per-code limit on new keys (§5).

Queries the intake needs use single-field indexes only (Firestore creates them automatically): `uploads where status ==
"new"`, `uploads where status == "deleted"`, `reviews where status == …`, `contributors where status == "deleting"`.

### 4.3 Statuses and what the intake script does

```
new ──(intake downloads)──▶ pulled ──(checks pass)──▶ passed
                                    └─(checks fail)──▶ failed  (reason)
any ──(person deletes)──▶ deleted
```

The intake script (written by another session on the team lead's PC from this section) runs with a separate read/write
identity (§8.4) and:

1. **Pull**: `uploads where status == "new"` whose ZIP exists in the bucket (and the video, if `video` is set). Download
   to `data/contrib/<yyyy-mm-dd>/<code>/` (outside git), verify both SHA-256 values, then set `status: "pulled"`,
   `pulled_at`. A record still `new` without its object 24 h after `created` is an abandoned upload: `failed`,
   `reason: "missing"` (the browser retries with the same id if the person comes back, which resets nothing: the
   script may also simply leave it).
2. **Check**: unzip, `format == "chevir-qeyd-1"`, frame arrays of the right length, the automatic quality rule
   ([COMMUNITY.md](COMMUNITY.md) §4: body ≥ 0.8, hands ≥ 0.3, ≥ 15 fps or video present, length within the kind's
   limit), later the human look. Set `passed` or `failed` + `reason` (`sha256`, `format`, `quality`, `review`).
   `split: "test"` clips (set C) never enter training.
3. **Reviews**: `reviews where status == "new"` → append to the review table, set `pulled` (`passed` after a look).
4. **Deletions**: `uploads` and `reviews where status == "deleted"` and no `purged_at` → delete the local copies and
   anything derived that is not yet trained into a published model, then set `purged_at`. A contributor left in
   `deleting` (a delete that failed half way) is finished by repeating the service's steps for that key: delete its
   objects, mark its uploads and reviews `deleted`, then the contributor.
5. Never copy codes, keys or any of this into git.

Counters for `/icma/` ([COMMUNITY.md](COMMUNITY.md) §4) are computed from `passed` uploads and `pulled`/`passed`
reviews by the same script; only totals go into `public/stats.json`.

## 5. Limits

Measured on the real /qeyd/ pipeline (headless Chrome, a public AzSLD video as the camera, 2026-12-03): the points JSON
is **4.1 KB per frame** with one hand visible (≈ 4.8 KB with both), and DEFLATE shrinks it **3.5×**. At 30 fps:

| | points JSON | ZIP (deflate) | video (2.5 Mbit/s) |
|---|---|---|---|
| sign, 3 s | 370–430 KB | ≈ 120 KB | ≈ 1 MB |
| sentence, 10 s | 1.2–1.4 MB | ≈ 400 KB | ≈ 3 MB |
| longest sentence, 40 s (page limit) | 5–5.8 MB | ≈ 1.7 MB | ≈ 12.5 MB |

A full /qeyd/ pass (82 signs, letters and names + 150 sentences) is ≈ 100 MB of ZIPs, ≈ 0.6 GB with video.

| Limit | Default | Env override |
|---|---|---|
| ZIP per recording | 12 MiB (covers a 40 s sentence at 60 fps without compression) | `LIMIT_MAX_ZIP_BYTES` |
| video per recording | 20 MiB (45 s × 2.5 Mbit/s plus VBR headroom) | `LIMIT_MAX_VIDEO_BYTES` |
| duration | 45 s (the page stops at 40 s) | `LIMIT_MAX_DURATION_MS` |
| per contributor key, per UTC day | 1,000 recordings, 2 GiB, 2,000 review rows | `LIMIT_DAILY_CLIPS`, `LIMIT_DAILY_BYTES`, `LIMIT_DAILY_REVIEW_ROWS` |
| review rows per request | 200 | `LIMIT_MAX_REVIEW_ROWS` |
| new contributor keys per code, per UTC day | 20 | `LIMIT_NEW_CONTRIBUTORS_PER_CODE` |
| per IP, per hour (each instance's memory) | consent 20, uploads 1,200, reviews 240, delete 20 | `LIMIT_IP_CONSENT`, `LIMIT_IP_UPLOADS`, `LIMIT_IP_REVIEWS`, `LIMIT_IP_DELETE` |

"Per code" limits are per contributor key, because codes are not unique (two people may both pick `P01`); the code
itself only limits how many new keys can be created under it. Per-IP limits live in memory, so nothing about IPs is
stored; with `--max-instances 3` the real ceiling is at most three times the number above. A Google Cloud budget alert
(§8.8) is the backstop for cost.

## 6. Bot protection

**Choice: reCAPTCHA Enterprise (score-based, invisible), checked only when a new contributor key is created** (the
first `POST /v1/consent` from a browser). Every later request has to carry that key, and the key is limited per day.

Why not Firebase App Check: App Check on the web uses reCAPTCHA Enterprise (or v3) as its attestation provider anyway,
so it would add the Firebase JS SDK to the bundle and a Firebase project to manage, and require a token on every
request, for no extra protection here. App Check is the better choice once there are many endpoints called anonymously
or a mobile app (Play Integrity / App Attest); switching later only changes `server/src/botcheck.js` and
`src/upload/client.js`.

Privacy: Google's script is loaded **only when the person presses Göndər** the first time, never on page load; the
consent texts say a Google bot check runs on the first send. The server does not send the IP to Google (no
`userIpAddress`). Deleting never needs the script. reCAPTCHA shows its badge in the corner while the page is open after
that first send.

`BOT_CHECK` must be set explicitly: `recaptcha` (production) or `off` (local tests only, logged as a warning). The
service refuses to start otherwise.

## 7. Browser side

| | |
|---|---|
| Switch | `VITE_UPLOAD_API` (build time, `.env.example`). Empty: no upload code in the build. |
| Bot key | `VITE_RECAPTCHA_SITE_KEY` (public, not a secret). Empty: no bot token (server must be `BOT_CHECK=off`). |
| Code | `src/upload/` (`client.js` API + contributor key + retry loop, `qeyd.js`, `rey.js`, `ui.js` dialogs, `zip.js`), loaded by a dynamic import in `src/qeyd/main.js` and `src/rey/main.js` only when the switch is set. |
| Texts | consent v2 `consentV2` in `src/i18n/<az\|en\|ru>/qeyd.json`, rey-1 `sendConsent` in `rey.json`, Send UI in `upload.json`. All marked draft for legal review. The pages are Azerbaijani-only, so only the `az` files are shown today. |

**/qeyd/**
- The page's own consent pop-up shows **consent v2** instead of v1, a code label that says "choose your own", an agree
  label that includes the age, and a separate tick **"Videonu da göndər"** (off by default; only points are sent
  unless it is ticked; disabled when "Videonu da saxla" is off). The record saved on the device has
  `version: "qeyd-2"` and `sendVideo`.
- People who come from the start pop-up on another page (`src/lib/startModalLauncher.js`, which still shows v1 and is
  the website person's file) skip that pop-up as before (hand-off unchanged). For them Göndər first opens a dialog with
  the v2 text, the video tick and the agree box. An earlier v2 consent for the same code is kept when they come back
  through the hand-off.
- A new card **"Komandaya göndərmək"** under the device card: `12 / 20 göndərildi`, a status line, **Göndər** /
  **Dayandır**, "Video seçimini dəyiş" and **"Göndərdiklərimi sil"**.
- Queue: every recording of this code in the device's IndexedDB (`chevir-qeyd`) that has no "sent" record in
  IndexedDB `chevir-upload` / `sent` is pending. Sending runs one recording at a time; on network or server errors it
  waits 5 s, 15 s, 45 s … up to 10 min, and resumes at once on the `online` event or when the page is opened again
  (`localStorage chevir-upload:qeyd-on:<code>` remembers that sending is on). A recording the server will never take
  (too large, too long) stays on the device and is reported. Deleting a recording on the device before it is sent
  takes it out of the queue.
- After the first successful send the **delete code** is shown in the card with Copy, Save as file and "Saxladım".
  It is shown until "Saxladım" is pressed and never again; the browser keeps it (`localStorage chevir-upload:<code>`)
  so "Göndərdiklərimi sil" works on this device with an empty field.
- "Endirilmişləri cihazdan sil" becomes "Endirilmiş və göndərilmişləri cihazdan sil" (sent recordings can be removed
  from the device too).

**/rey/**: a **Göndər** button next to "CSV endir"; the first press shows the rey-1 consent dialog. It sends the CSV's
rows; while sending is on, every "Saxla" sends the changed answer 1.5 s later. Queue in `localStorage
chevir-rey:sent:<release>:<code>` (the `saved` time of each sent item, with the contributor key). Status line
`3 / 5 cavab göndərildi`, the same delete code box and "Göndərdiklərimi sil".

After a delete: the browser forgets the key, the "sent" marks for this code are cleared, sending stops. Pressing Göndər
again creates a new key with a new delete code.

## 8. Deployment (Google Cloud)

Nothing here has been run yet. Commands are for bash with the Google Cloud CLI (`gcloud`), logged in as a project owner.

### 8.1 Variables and project

A separate project for contributions is recommended (separate billing view, separate access list, nothing in common
with the signups).

```bash
export PROJECT_ID=chevir-contrib            # globally unique; pick another if taken
export REGION=europe-west3                  # Frankfurt; the lawyer confirms the region (COMMUNITY.md question 1)
export BUCKET=${PROJECT_ID}-uploads
export SA=chevir-upload                     # runtime service account of the Cloud Run service
export SA_EMAIL=${SA}@${PROJECT_ID}.iam.gserviceaccount.com

gcloud projects create $PROJECT_ID          # or use an existing one
gcloud billing projects link $PROJECT_ID --billing-account=XXXXXX-XXXXXX-XXXXXX
gcloud config set project $PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com storage.googleapis.com iamcredentials.googleapis.com recaptchaenterprise.googleapis.com
```

### 8.2 Bucket

```bash
gcloud storage buckets create gs://$BUCKET --location=$REGION \
  --uniform-bucket-level-access --public-access-prevention --default-storage-class=STANDARD
cat > /tmp/cors.json <<'EOF'
[{ "origin": ["https://chevirapp.com", "https://www.chevirapp.com", "http://localhost:5173", "http://localhost:4173"],
   "method": ["PUT"], "responseHeader": ["Content-Type", "x-goog-content-length-range"], "maxAgeSeconds": 3600 }]
EOF
gcloud storage buckets update gs://$BUCKET --cors-file=/tmp/cors.json
```

Bucket CORS only allows exact origins, not patterns. To test a Vercel preview against the real bucket, add that
preview's URL to the list (or, while testing, `"*"`: the signed URL is the permission, CORS adds no protection to it).
Optional: `--soft-delete-duration=0` if deleted files must not be recoverable for the default 7 days (lawyer's call:
soft delete keeps deleted contributions for a week).

### 8.3 Firestore

```bash
gcloud firestore databases create --location=$REGION --type=firestore-native
```

No security rules are needed for the service (server libraries use IAM, not rules); keep the default rules that deny
all client access. Optional TTL for the per-code counters: not needed, they are one small document per code.

### 8.4 Service accounts and roles (least privilege)

```bash
gcloud iam service-accounts create $SA --display-name="Chevir upload service"

# bucket only (create signed uploads, overwrite on retry, delete on request, check existence); no bucket admin
gcloud storage buckets add-iam-policy-binding gs://$BUCKET --member=serviceAccount:$SA_EMAIL --role=roles/storage.objectUser
# Firestore read/write (data only, no index or database admin)
gcloud projects add-iam-policy-binding $PROJECT_ID --member=serviceAccount:$SA_EMAIL --role=roles/datastore.user
# signing URLs without a key file: the account signs as itself through the IAM signBlob API
gcloud iam service-accounts add-iam-policy-binding $SA_EMAIL --member=serviceAccount:$SA_EMAIL \
  --role=roles/iam.serviceAccountTokenCreator
# create reCAPTCHA assessments
gcloud projects add-iam-policy-binding $PROJECT_ID --member=serviceAccount:$SA_EMAIL --role=roles/recaptchaenterprise.agent
```

No service-account **key files** are created: on Cloud Run the account's credentials come from the metadata server.
For the intake script on the team lead's PC, use their own Google login (`gcloud auth application-default login`) with
`roles/storage.objectUser` on the bucket and `roles/datastore.user`; do not give the runtime account to people.

### 8.5 reCAPTCHA key

```bash
gcloud recaptcha keys create --display-name="chevirapp.com upload" --web --integration-type=score \
  --domains=chevirapp.com,www.chevirapp.com,localhost
# prints the key id, e.g. 6Lc...: this is RECAPTCHA_SITE_KEY (server) and VITE_RECAPTCHA_SITE_KEY (site)
```

Vercel preview domains change per deployment; add a stable branch preview domain if previews must pass the bot check,
or test previews against a local or staging service with `BOT_CHECK=off`.

### 8.6 Deploy the service

```bash
cd server
gcloud run deploy chevir-upload --source . --region=$REGION --service-account=$SA_EMAIL \
  --allow-unauthenticated --ingress=all --cpu=1 --memory=256Mi --concurrency=80 \
  --min-instances=0 --max-instances=3 --timeout=120 \
  --set-env-vars="GOOGLE_CLOUD_PROJECT=$PROJECT_ID,BUCKET=$BUCKET,DB=firestore,STORE=gcs,BOT_CHECK=recaptcha,RECAPTCHA_SITE_KEY=6Lc...,TRUST_PROXY=1"
curl -s "$(gcloud run services describe chevir-upload --region=$REGION --format='value(status.url)')/v1/health"
```

`--allow-unauthenticated` is needed because browsers call it directly. Optional: map `upload.chevirapp.com` with a
domain mapping or a load balancer (then set `TRUST_PROXY` hops accordingly, §8.7).

### 8.7 Environment variables

Service (`server/src/config.js`):

| Variable | Production | Meaning |
|---|---|---|
| `GOOGLE_CLOUD_PROJECT` | project id | |
| `DB` | `firestore` | `memory` only for tests |
| `FIRESTORE_DATABASE` | `(default)` | |
| `STORE` | `gcs` | `local` = fake bucket served by the service itself (tests) |
| `BUCKET` | bucket name | |
| `SIGNED_URL_TTL_S` | `600` | lifetime of upload URLs |
| `BOT_CHECK` | `recaptcha` | must be set; `off` for local tests only |
| `RECAPTCHA_SITE_KEY` | key id | |
| `RECAPTCHA_PROJECT` | (project id) | if the key lives in another project |
| `RECAPTCHA_MIN_SCORE` | `0.5` | |
| `CONSENT_VERSIONS` | `qeyd-2,rey-1` | accepted consent versions; when a text changes, bump the version in the i18n file and here |
| `ALLOWED_ORIGINS`, `ALLOWED_ORIGIN_PATTERNS` | (defaults, §3) | comma lists; patterns are regular expressions |
| `TRUST_PROXY` | `1` | take the client IP from the last `X-Forwarded-For` entry (Cloud Run); behind an external load balancer the client is the second to last: adjust `clientIp()` in `app.js` |
| `LIMIT_*` | (defaults, §5) | |
| `PORT` | set by Cloud Run | |
| `LOCAL_STORE_DIR`, `PUBLIC_URL` | (tests) | for `STORE=local` |

Site (Vercel project settings → Environment Variables, then redeploy; Vite reads them at build time):

| Variable | Value |
|---|---|
| `VITE_UPLOAD_API` | the service URL, e.g. `https://chevir-upload-xxxxx-ey.a.run.app` (no trailing slash) |
| `VITE_RECAPTCHA_SITE_KEY` | the reCAPTCHA key id |

Set them for **Preview** first to test on a preview deployment; set them for **Production** only after the legal check.

### 8.8 Logs and budget

- Cloud Run request logs include the client IP (`httpRequest.remoteIp`); the service's own logs do not (route, status,
  time only). To keep IPs short-lived, lower the `_Default` log bucket retention (default 30 days):
  `gcloud logging buckets update _Default --location=global --retention-days=7`, or exclude request logs:
  `gcloud logging sinks update _Default --add-exclusion=name=no-run-requests,filter='resource.type="cloud_run_revision" AND log_id("run.googleapis.com/requests")'`
  (COMMUNITY.md question 12).
- Budget alert: Billing → Budgets & alerts → a monthly budget (e.g. 20 USD) with e-mail at 50/90/100 %.

### 8.9 Switching on, off and rotating

- **On (preview)**: set the two `VITE_*` variables for Preview, open a preview, record, send, check the bucket and
  Firestore, delete with the code.
- **On (production)**: after the legal check, set them for Production and redeploy. Before that, replace the `_todo`
  draft markers in the i18n files with the approved texts and bump the versions if the text changed.
- **Off**: remove `VITE_UPLOAD_API` from Vercel and redeploy (the UI disappears; what was sent stays until deleted). To
  stop accepting at once, before the site is redeployed:
  `gcloud run services remove-iam-policy-binding chevir-upload --region=$REGION --member=allUsers --role=roles/run.invoker`
  (every request then gets 403; `add-iam-policy-binding` with the same arguments turns it back on).
- **Rotating**:
  - Service account keys: there are none (signing uses IAM signBlob), so nothing to rotate. If a key file was ever
    created by hand, delete it (`gcloud iam service-accounts keys list/delete`).
  - reCAPTCHA key: create a new key (§8.5), set it in Cloud Run (`gcloud run services update chevir-upload
    --update-env-vars=RECAPTCHA_SITE_KEY=...`) and in Vercel, redeploy the site, then delete the old key
    (`gcloud recaptcha keys delete OLD`). Tokens from the old key fail only for new contributors during the switch.
  - Signed URLs: they expire after 10 minutes and are signed with Google-managed keys that Google rotates.
  - Delete codes: never rotate (people keep them); a person who lost theirs writes to devteam@chevirapp.com, and the
    team can only help by deleting the code's contributions after verifying it is them (no way to find them otherwise
    is intentional).

## 9. Local development and tests

```bash
# API tests (memory database, fake bucket): also run by CI as tools/verify_upload.mjs
node --test server/test/api.test.js

# the same tests against the Firestore emulator (Java 21+; firebase-tools downloads the emulator).
# In an empty folder outside the repo:
echo '{"emulators":{"firestore":{"host":"127.0.0.1","port":8085},"ui":{"enabled":false}}}' > firebase.json
npx firebase-tools emulators:start --only firestore --project demo-chevir-test
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node --test server/test/api.test.js

# run the service locally
cd server && npm ci
PORT=8787 DB=memory STORE=local BOT_CHECK=off node src/index.js        # or: npm run dev (port 8080)
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 GOOGLE_CLOUD_PROJECT=demo-chevir PORT=8787 DB=firestore STORE=local BOT_CHECK=off node src/index.js

# the site against it
VITE_UPLOAD_API=http://localhost:8787 npm run dev

# browser check of both builds (Puppeteer, fake camera; not in CI)
npx vite build --outDir /tmp/dist-off
VITE_UPLOAD_API=http://localhost:8787 npx vite build --outDir /tmp/dist-on
node tools/e2e_upload.mjs --dist /tmp/dist-off --camera signer.y4m
node tools/e2e_upload.mjs --dist /tmp/dist-on --api http://localhost:8787 --bucket <LOCAL_STORE_DIR> --camera signer.y4m
```

`STORE=local` serves `PUT /_local/o/<path>?exp=…&sig=…` itself and checks what a GCS V4 signed URL checks: expiry,
signature over path, `Content-Type` and the exact length in `x-goog-content-length-range`. The camera file for the
browser check can be made from any sign video: `ffmpeg -i in.mp4 -vf scale=640:360,fps=30 -pix_fmt yuv420p signer.y4m`.

## 10. Room for POST /v1/corrections (session 20)

Corrections from `/tercume/` and `/danis/` ([COMMUNITY.md](COMMUNITY.md) §2.3) fit the same pattern:

- consent kind `corr` (version `corr-1`): add it to `CONSENT_VERSIONS`; `POST /v1/consent` already accepts any
  `<kind>-<n>` in that list and stores it under `contributor.consent.corr`;
- `POST /v1/corrections` like `/v1/reviews`: JSON rows (`page, via, t, shown, chosen, alternatives`, sentence id,
  model versions) upserted by contributor key + sentence id into a `corrections` collection with the same statuses;
- the optional points of a corrected sentence as an upload with `kind: "corr-points"` in `/v1/uploads` (add the kind
  next to `clip`; never video);
- `/v1/delete` then also tombstones `corrections where contributor == key` (one more block in `del()`).

## 11. Open points

- The consent texts are drafts for legal review (COMMUNITY.md §6), adapted to what was built: sending continues
  automatically after Göndər until Dayandır, storage is named as Google Cloud, and the reCAPTCHA check is mentioned.
  The Russian texts are a draft translation.
- Region of the bucket and Firestore (lawyer), log retention, soft delete of deleted files.
- The other pages' start pop-up (website person's files) still shows consent v1; see the PR for the proposed change.
