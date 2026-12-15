# Pixel recruitment

The form submits every applicant field to the same-origin "/api/applications" Vercel Function. That function calls a Google Apps Script endpoint, which appends to the supplied Google Sheet. Google Sheets is the only submission database; SQLite is no longer used.

## Deployment status

The Google Apps Script endpoint is authorized, deployed, and configured in sheets-config.mjs. A live test submission was saved and visually verified in the supplied sheet. Retrying returned the same ID without another row, and a separate request with the same email was rejected with HTTP 409.

The single marked test row is named "TEST - Pixel Sheets Integration" with application ID PIXEL-7e33e66b-1f32-4648-bbf2-814d45459466. Its contact fields are synthetic. It is left in the sheet as verification evidence.

Script project: https://script.google.com/u/0/home/projects/1ZR2qmhv_vYJ9jtl8bTazHrS_14wuP810vZAmlI8duqqXy3ddiPeQZ5gP/edit

The deployed /exec URL is already in sheets-config.mjs. It is a public submission address, not a credential. Do not commit Google account credentials or OAuth tokens.

## Repo owner's work

Merge this branch. The existing Vercel Git integration can deploy the merged code automatically. No Google keys, Vercel secrets, or separate database setup are required. The current hosted preview form will not change until the merged code is deployed by that integration.

vercel.json runs npm run build before deploying, serves static files from public/, and deploys api/applications.mjs with a 60-second maximum duration. The build runs all tests and checks API imports, the configured endpoint, role data, frontend assets, and JavaScript syntax. A failed check blocks deployment. The repository root must remain the Vercel project root so both the function and the frontend are discovered. If the existing project disables automatic Git deployments or points to a different root, the owner will need to correct that existing setting.

## Submission endpoint

The spreadsheet owner approved publishing a public submission-only Apps Script endpoint. It accepts validated submissions, generates unique PIXEL-UUID application IDs, and never offers a read, update, or delete API. A script lock serializes duplicate checks and writes. Repeating the same request returns the same ID without another row; new requests with an already-used normalized email are rejected. Formula-like text is escaped, and phone numbers remain text.

The endpoint is anonymous, like the public recruitment form: someone who knows its URL can submit valid application data. Keep the spreadsheet itself Restricted and only grant editor access to trusted people. The public endpoint does not need public editor access to the sheet.

The script targets tab gid=0 in spreadsheet 1MFwSImbYit2S5DfYVoTFrIpNNFM7dy5cFelKVqL6Lrs. It initializes twelve column headers on its first successful submission and refuses unexpected columns rather than overwriting data. Source is in google-apps-script/Code.gs. When changing the script later, deploy a new version of the existing deployment to retain its URL.

## Local development and checks

Requires Node 24. Run npm start and open http://localhost:3000. Run npm test for validation, unique IDs, duplicate/retry behavior, formula protection, storage failures, Vercel request handling, and raw HTTP submission checks. Google services are simulated by the tests; they do not prove live connectivity.

The committed Google endpoint is used by default. GOOGLE_SCRIPT_URL is an optional local/server environment override, useful for pointing previews at a separate test script. No shared secret is used. The form reports success only after the Google script confirms a stored ID; missing configuration or unavailable storage returns HTTP 503.

.vercelignore excludes local secrets, historical data, and source archives from uploads. Tests and the Apps Script source remain available during the build; only public/ is served as static content. Historical tracked data/applications.sqlite is untouched and is not migrated or used. Google Apps Script quotas apply; this setup is intended for modest recruitment traffic.

## Failure handling

Malformed or oversized requests are rejected without calling storage. Storage/network failures and malformed Google responses return a retryable error without claiming a save. Unexpected exceptions are contained at the API and local server boundaries, and disconnected clients do not terminate the local process. The local server also limits incomplete request uploads to 15 seconds. The frontend retains the request reference on retry and shows a simple success message; application IDs remain stored in the sheet.

Tests cover real local server requests, simultaneous malformed requests, an interrupted upload, closed response connections, malformed storage acknowledgements, and browser UUID fallback. A passing build cannot guarantee that Google or Vercel will always be available; the form handles outages without displaying false success.
