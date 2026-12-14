const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';

export interface DriveDeck {
  id: string;
  name: string;
  modifiedTime: string;
}

export interface DriveSource {
  apiKey: string;
  folderId: string;
}

/** The message is meant to be shown on screen. */
export class DriveError extends Error {}

type Fetch = typeof fetch;

/** Accepts a bare folder ID or a whole Drive folder link. */
export function parseFolderId(input: string): string {
  const fromLink = /\/folders\/([\w-]+)/.exec(input);
  const id = fromLink ? fromLink[1] : input.trim();
  return /^[\w-]+$/.test(id) ? id : '';
}

export function downloadUrl(fileId: string, apiKey: string): string {
  return `${API}/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`;
}

async function getJson(url: string, fetchImpl: Fetch) {
  let response: Response;
  try {
    response = await fetchImpl(url);
  } catch {
    throw new DriveError('Bez připojení k internetu.');
  }
  if (response.ok) {
    return response.json();
  }
  if (response.status === 404) {
    throw new DriveError('Složka nebyla nalezena nebo není sdílená odkazem.');
  }
  if (response.status === 400 || response.status === 403) {
    const body = await response.json().catch(() => null);
    console.log('Drive API:', body?.error?.message ?? response.status);
    throw new DriveError('Google odmítl požadavek. Zkontrolujte API klíč a povolené Drive API.');
  }
  throw new DriveError(`Google Drive vrátil chybu ${response.status}.`);
}

export async function listDecks(
  { apiKey, folderId }: DriveSource,
  fetchImpl: Fetch = fetch,
): Promise<DriveDeck[]> {
  if (!apiKey || !folderId) {
    throw new DriveError(
      'Chybí nastavení Drive. Doplňte EXPO_PUBLIC_GOOGLE_API_KEY a EXPO_PUBLIC_DRIVE_FOLDER_ID do .env.',
    );
  }
  const key = encodeURIComponent(apiKey);

  // Listing a private or mistyped folder returns an empty list, so check the folder itself first.
  const folder = await getJson(
    `${API}/${encodeURIComponent(folderId)}?fields=mimeType&key=${key}`,
    fetchImpl,
  );
  if (folder.mimeType !== FOLDER_TYPE) {
    throw new DriveError('Zadané ID nepatří složce.');
  }

  const query = encodeURIComponent(
    `'${folderId}' in parents and mimeType='application/pdf' and trashed=false`,
  );
  const fields = encodeURIComponent('nextPageToken,files(id,name,modifiedTime)');
  const decks: DriveDeck[] = [];
  let pageToken = '';
  do {
    const page = await getJson(
      `${API}?q=${query}&fields=${fields}&orderBy=name&pageSize=100&key=${key}` +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''),
      fetchImpl,
    );
    decks.push(...page.files);
    pageToken = page.nextPageToken ?? '';
  } while (pageToken);
  return decks;
}
