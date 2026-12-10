import "server-only";
import { getGoogleAccessToken } from "./google-auth";

const SHEET_TAB_NAME = "Tracker";
const SHEET_RANGE = `'${SHEET_TAB_NAME}'!A1:Z`;

export async function fetchTrackerSheetRows(options?: {
  sheetId?: string;
  accessToken?: string;
  fetchImpl?: typeof fetch;
}): Promise<string[][]> {
  const sheetId = (
    options?.sheetId ??
    process.env.LIBRARY_SHEET_ID ??
    process.env.GOOGLE_SHEET_ID
  )?.trim();
  if (!sheetId) {
    throw new Error("Missing LIBRARY_SHEET_ID (or GOOGLE_SHEET_ID) environment variable");
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  const accessToken = options?.accessToken ?? (await getGoogleAccessToken(fetchImpl));

  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}` +
    `/values/${encodeURIComponent(SHEET_RANGE)}?valueRenderOption=FORMATTED_VALUE`;

  const res = await fetchImpl(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Google Sheets API error (${res.status}): ${detail.slice(0, 200)}`);
  }

  const payload = (await res.json()) as { values?: unknown[][] };
  if (!Array.isArray(payload.values)) {
    return [];
  }

  return payload.values.map((row) =>
    Array.isArray(row) ? row.map((cell) => (cell == null ? "" : String(cell))) : []
  );
}
