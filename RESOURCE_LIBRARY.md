# Resource Library Setup

The Staff homepage (`/staff`) displays a **Resource Library** backed by a Google Sheet (`Tracker` tab), with thumbnails synced from Google Drive into Supabase Storage. Everything is fetched server-side, cached for 5 minutes, and restricted to signed-in `staff` users.

## Environment Variables

Add these to `.env.local` for local development and to **Vercel → Project Settings → Environment Variables** for production. **Never** prefix any of these with `NEXT_PUBLIC_`.

| Variable | Required | Description |
| --- | --- | --- |
| `GOOGLE_SHEET_ID` (or `LIBRARY_SHEET_ID`) | Yes | Google Sheet ID (the segment between `/d/` and `/edit` in the sheet URL). |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Yes | Service account email (e.g. `resource-library@project.iam.gserviceaccount.com`). |
| `GOOGLE_PRIVATE_KEY` | Yes | PEM private key from the service account JSON key. Keep `\n` escapes when pasting into `.env.local` or Vercel. |
| `REVALIDATE_SECRET` | Yes | Long random token used to authorise `POST /api/revalidate` calls from the sheet. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Already used by the app; also used for thumbnail storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Already used by the app; server-only key used to upload thumbnails and persist fallback cache snapshots. |
| `LIBRARY_THUMBNAIL_BUCKET` | No | Public Supabase Storage bucket for synced thumbnails (default: `library-thumbnails`). |
| `LIBRARY_CACHE_BUCKET` | No | Private Supabase Storage bucket for error-fallback cache snapshots (default: `library-cache`). |

## Google Cloud & Drive Setup

1. **Create a Google Cloud project** (or select your existing ipNX/MNS project) in [Google Cloud Console](https://console.cloud.google.com/).
2. **Enable APIs**:
   - **Google Sheets API**
   - **Google Drive API**
3. **Create a Service Account**:
   - Go to **IAM & Admin → Service Accounts → Create Service Account**.
   - No broad IAM project role is needed.
   - Open the service account → **Keys → Add Key → Create new key → JSON**.
   - Copy `client_email` into `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `private_key` into `GOOGLE_PRIVATE_KEY`.
4. **Share the Sheet and Drive files**:
   - Open the Resource Library Google Sheet and share it with `GOOGLE_SERVICE_ACCOUNT_EMAIL` as **Viewer**.
   - Share the Google Drive folder(s) containing the linked PDFs, Slides/PPTs, videos, and infographics with `GOOGLE_SERVICE_ACCOUNT_EMAIL` as **Viewer** so the Drive API can read their thumbnails.
5. **Sheet format**:
   - **`Tracker` tab**: columns are read by header name in row 1 (not column position):
     `ID`, `Name`, `Description`, `Category` (single value), `Tags` (comma-separated, optional), `Format`, `Status`, `Assigned to`, `% Complete`, `Due date`, `Priority`, `Audience`, `Link to file`, `Notes`, `Last updated`, `Flag` (plus an optional `Thumbnail` column).
   - **`Lists` tab**: defines the category names and display order via header names (`Category` and `Order` / `Display Order` / `Category Order`). Categories are never hard-coded; the filter chips render in `Lists` order, empty categories are automatically hidden, and items whose category is missing or not in `Lists` fall under **More resources**.
   - Only rows where `Status` is exactly `Published`, `Link to file` is a valid `https://` URL, and `Category` is non-empty are returned.
   - Thumbnails are automatically synced to Supabase Storage for **Google Drive** files (Slides/PPT, PDF, Video) and **YouTube** videos (`youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`). An optional `Thumbnail` column URL overrides automatic syncing.
   - Internal columns (`Assigned to`, `% Complete`, `Due date`, `Priority`, `Notes`, `Flag`) are never returned to the browser.

## Supabase Storage Buckets

The app attempts to auto-create the buckets on first sync using `SUPABASE_SERVICE_ROLE_KEY`, or you can create them manually in **Supabase → Storage**:

- **`library-thumbnails`** — **Public** bucket (stores synced image thumbnails only; allowed MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/gif`).
- **`library-cache`** — **Private** bucket (`public: false`; stores the server-only fallback JSON snapshot used when Google Sheets is temporarily unreachable).

## Optional: Instant Refresh on Sheet Edit (`/api/revalidate`)

By default, the library revalidates every **5 minutes**. To refresh immediately whenever someone edits the `Tracker` tab, add an installable Apps Script trigger (**Extensions → Apps Script** in the Google Sheet):

```javascript
function triggerLibraryRevalidate() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty("REVALIDATE_URL"); // e.g. https://your-domain.vercel.app/api/revalidate
  const secret = props.getProperty("REVALIDATE_SECRET");

  UrlFetchApp.fetch(url, {
    method: "post",
    headers: {
      Authorization: "Bearer " + secret,
    },
    muteHttpExceptions: true,
  });
}
```

1. In Apps Script **Project Settings → Script Properties**, add `REVALIDATE_URL` and `REVALIDATE_SECRET` (matching Vercel's `REVALIDATE_SECRET`).
2. Under **Triggers → Add Trigger**, run `triggerLibraryRevalidate` on **From spreadsheet → On edit** (or **On change**).

## Architecture & Swapping Data Sources

- `lib/library/index.ts` exposes `getLibraryItems()`, backed by `LibraryAdapter` (`lib/library/types.ts`).
- When moving from Google Sheets to Supabase Postgres, implement `LibraryAdapter` against Postgres and swap `createSheetsLibraryAdapter()` in `lib/library/index.ts` — no UI or API route changes are required.
- `GET /api/library` enforces a signed-in `staff` profile (returns `401` when signed out, `403` for contractors/customers).
