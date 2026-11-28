// Datenblätter direkt aus Google Drive laden.
// Ablauf: Google-Anmeldung (Google Identity Services, nur Recht "drive.file"),
// dann Googles eigene Dateiauswahl (Picker). Die App sieht nur die Dateien,
// die der Anwender dort ausdrücklich auswählt, und lädt sie anschließend herunter.

const GIS_URL = "https://accounts.google.com/gsi/client";
const GAPI_URL = "https://apis.google.com/js/api.js";
const SCOPE = "https://www.googleapis.com/auth/drive.file";

export interface GoogleZugang {
  clientId: string;
  apiKey: string;
}

/** Vorbelegung beim Veröffentlichen (Build-Variablen), sonst aus den Einstellungen. */
export const GOOGLE_STANDARD: GoogleZugang = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "",
  apiKey: import.meta.env.VITE_GOOGLE_API_KEY ?? "",
};

export function googleKonfiguriert(z: GoogleZugang): boolean {
  return z.clientId.trim() !== "" && z.apiKey.trim() !== "";
}

/** Projektnummer = Ziffern vor dem ersten "-" der Client-ID. Der Picker braucht sie als App-ID. */
export function appIdAusClientId(clientId: string): string {
  const m = /^(\d+)-/.exec(clientId.trim());
  return m ? m[1] : "";
}

const geladen = new Map<string, Promise<void>>();
function ladeSkript(src: string): Promise<void> {
  let p = geladen.get(src);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        geladen.delete(src);
        reject(new Error("Google-Dienste konnten nicht geladen werden. Internetverbindung prüfen."));
      };
      document.head.appendChild(s);
    });
    geladen.set(src, p);
  }
  return p;
}

// Minimale Typen für die globalen Google-Bibliotheken.
interface TokenAntwort {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}
interface TokenClient {
  requestAccessToken: (o?: { prompt?: string }) => void;
}
interface GoogleGlobal {
  accounts: {
    oauth2: {
      initTokenClient: (o: {
        client_id: string;
        scope: string;
        callback: (r: TokenAntwort) => void;
        error_callback?: (e: { type: string; message?: string }) => void;
      }) => TokenClient;
    };
  };
  picker: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}
declare global {
  interface Window {
    google?: GoogleGlobal;
    gapi?: { load: (name: string, cb: { callback: () => void; onerror: () => void }) => void };
  }
}

let token: { wert: string; gueltigBis: number } | null = null;

async function holeToken(clientId: string): Promise<string> {
  if (token && Date.now() < token.gueltigBis - 60_000) return token.wert;
  await ladeSkript(GIS_URL);
  const g = window.google;
  if (!g?.accounts?.oauth2) throw new Error("Google-Anmeldung ist nicht verfügbar.");
  return new Promise<string>((resolve, reject) => {
    const client = g.accounts.oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: SCOPE,
      callback: (r) => {
        if (r.error || !r.access_token) {
          reject(new Error(r.error === "access_denied" ? "Zugriff auf Google Drive wurde nicht erlaubt." : `Google-Anmeldung fehlgeschlagen: ${r.error_description ?? r.error ?? "unbekannt"}`));
          return;
        }
        token = { wert: r.access_token, gueltigBis: Date.now() + (r.expires_in ?? 3600) * 1000 };
        resolve(r.access_token);
      },
      error_callback: (e) =>
        reject(new Error(e.type === "popup_closed" ? "Anmeldefenster wurde geschlossen." : e.type === "popup_failed_to_open" ? "Das Anmeldefenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben." : `Google-Anmeldung fehlgeschlagen (${e.type}).`)),
    });
    client.requestAccessToken({ prompt: token ? "" : "consent" });
  });
}

async function ladePicker(): Promise<void> {
  await ladeSkript(GAPI_URL);
  await new Promise<void>((resolve, reject) => {
    if (!window.gapi) return reject(new Error("Google-Dateiauswahl ist nicht verfügbar."));
    window.gapi.load("picker", { callback: () => resolve(), onerror: () => reject(new Error("Google-Dateiauswahl konnte nicht geladen werden.")) });
  });
}

interface GewaehltesDokument {
  id: string;
  name: string;
  mimeType: string;
}

function zeigePicker(z: GoogleZugang, accessToken: string): Promise<GewaehltesDokument[]> {
  const p = window.google!.picker;
  return new Promise((resolve) => {
    const ansicht = new p.DocsView(p.ViewId.DOCS).setMimeTypes("application/pdf").setIncludeFolders(true).setSelectFolderEnabled(false);
    const picker = new p.PickerBuilder()
      .setTitle("Datenblätter auswählen (PDF)")
      .setLocale("de")
      .addView(ansicht)
      .addView(new p.DocsUploadView())
      .enableFeature(p.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(accessToken)
      .setDeveloperKey(z.apiKey.trim())
      .setAppId(appIdAusClientId(z.clientId))
      .setOrigin(window.location.origin)
      .setCallback((daten: { action: string; docs?: GewaehltesDokument[] }) => {
        if (daten.action === p.Action.PICKED) resolve(daten.docs ?? []);
        else if (daten.action === p.Action.CANCEL) resolve([]);
      })
      .build();
    picker.setVisible(true);
  });
}

async function ladeDatei(doc: GewaehltesDokument, accessToken: string): Promise<File> {
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(doc.id)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) {
    if (r.status === 401) token = null;
    throw new Error(`„${doc.name}“ konnte nicht aus Google Drive geladen werden (Fehler ${r.status}).`);
  }
  const blob = await r.blob();
  const name = doc.name.toLowerCase().endsWith(".pdf") ? doc.name : `${doc.name}.pdf`;
  return new File([blob], name, { type: "application/pdf" });
}

/** Lädt die Google-Bibliotheken vorab, damit sich das Anmeldefenster beim Klick sofort öffnet. */
export function googleVorladen(z: GoogleZugang) {
  if (!googleKonfiguriert(z)) return;
  ladeSkript(GIS_URL).catch(() => undefined);
  ladePicker().catch(() => undefined);
}

/** Öffnet Anmeldung und Dateiauswahl und liefert die gewählten PDFs als Dateien. */
export async function dateienAusGoogleDrive(z: GoogleZugang): Promise<File[]> {
  if (!googleKonfiguriert(z)) throw new Error("Für Google Drive fehlen Client-ID und API-Schlüssel (Einstellungen).");
  if (!appIdAusClientId(z.clientId)) throw new Error("Die Google Client-ID hat nicht das erwartete Format (…-….apps.googleusercontent.com).");
  // Anmeldung zuerst, damit das Pop-up direkt aus dem Klick heraus öffnet.
  const [accessToken] = await Promise.all([holeToken(z.clientId), ladePicker()]);
  const docs = await zeigePicker(z, accessToken);
  const pdfs = docs.filter((d) => d.mimeType === "application/pdf" || d.name.toLowerCase().endsWith(".pdf"));
  return Promise.all(pdfs.map((d) => ladeDatei(d, accessToken)));
}
