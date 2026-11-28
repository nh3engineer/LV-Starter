// Speichern im Browser (automatisch) und als Projektdatei (.lvp.json).
import type { LVProjekt } from "../core/model";
import type { Vorlage } from "../core/vorlagen";

const K_PROJEKT = "lvstarter.projekt";
const K_EINST = "lvstarter.einstellungen";
const K_VORLAGEN = "lvstarter.vorlagen";

export interface Einstellungen {
  apiKey: string;
  kiVerwenden: boolean;
  leitfabrikatVorschlagen: boolean;
  googleClientId: string;
  googleApiKey: string;
}

function lies<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

function schreibe(key: string, wert: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(wert));
  } catch {
    // Speicher voll oder gesperrt: still ignorieren, Datei-Speichern geht weiterhin.
  }
}

export const ladeProjekt = () => lies<LVProjekt>(K_PROJEKT);
export const speichereProjekt = (p: LVProjekt) => schreibe(K_PROJEKT, p);

export const ladeEinstellungen = (): Einstellungen => ({
  apiKey: "",
  kiVerwenden: true,
  leitfabrikatVorschlagen: false,
  googleClientId: "",
  googleApiKey: "",
  ...(lies<Partial<Einstellungen>>(K_EINST) ?? {}),
});
export const speichereEinstellungen = (e: Einstellungen) => schreibe(K_EINST, e);

export const ladeEigeneVorlagen = () => lies<Vorlage[]>(K_VORLAGEN) ?? [];
export const speichereEigeneVorlagen = (v: Vorlage[]) => schreibe(K_VORLAGEN, v);

export function pruefeProjekt(daten: unknown): LVProjekt {
  const p = daten as LVProjekt;
  if (!p || p.version !== 1 || !Array.isArray(p.wurzel) || !p.meta) {
    throw new Error("Die Datei ist keine gültige LV-Starter-Projektdatei.");
  }
  return p;
}

export function herunterladen(blob: Blob, dateiname: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function dateiname(p: LVProjekt, endung: string): string {
  const basis = (p.meta.projekt || "LV").replace(/[\\/:*?"<>|]+/g, "_").trim().slice(0, 60) || "LV";
  return `${basis}${endung}`;
}

/** Druckt HTML über einen unsichtbaren Rahmen (Druckdialog → "Als PDF speichern"). */
export function druckeHtml(html: string) {
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  document.body.appendChild(frame);
}
