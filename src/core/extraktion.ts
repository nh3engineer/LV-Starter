// Ergebnis des Datenblatt-Auslesens und Umwandlung in eine LV-Position.
import { neuePosition, neuerParam, type LVPosition, type TechParam } from "./model";
import { findeVorlage, type Vorlage } from "./vorlagen";

export interface ExtrahierterWert {
  key: string;
  label: string;
  wert: string;
  einheit: string;
}

export interface ExtraktionsErgebnis {
  datei: string;
  methode: "ki" | "text";
  vorlageId: string;
  hersteller: string;
  typ: string;
  kurzbeschreibung: string;
  werte: ExtrahierterWert[];
  hinweise: string[];
}

const BEKANNTE_HERSTELLER = [
  "Güntner", "Guentner", "GEA", "Bitzer", "Danfoss", "Mycom", "Mayekawa", "Frick", "Johnson Controls",
  "Sabroe", "Grasso", "Kelvion", "Alfa Laval", "SWEP", "Baltimore Aircoil", "BAC", "Jaeggi", "Thermofin",
  "Grundfos", "Hermetic", "Witt", "Hansen", "Parker", "Herl", "Teko", "Roller", "Cabero", "Thermokey",
  "LU-VE", "Vahterus", "KSB", "Wilo", "Schmierer", "Kobelco", "Howden", "Carrier", "Trane", "Daikin",
  "Kältetechnik Dresen", "ECO", "Searle", "Küba", "Kueba", "Emerson", "Copeland", "Refcomp", "Frascold",
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Erkennt den Komponententyp anhand der Häufigkeit der Erkennungswörter. */
export function erkenneVorlage(text: string, vorlagen: Vorlage[]): Vorlage {
  let beste: Vorlage | null = null;
  let besteTreffer = 0;
  const lower = text.toLowerCase();
  for (const v of vorlagen) {
    let treffer = 0;
    for (const w of v.erkennung) {
      const re = new RegExp(escapeRegex(w.toLowerCase()), "g");
      treffer += (lower.match(re) ?? []).length;
    }
    if (treffer > besteTreffer) {
      besteTreffer = treffer;
      beste = v;
    }
  }
  return beste ?? findeVorlage(vorlagen, "allgemein");
}

const ZAHL = String.raw`[-+]?\d{1,3}(?:[.\s]\d{3})*(?:[.,]\d+)?|[-+]?\d+(?:[.,]\d+)?`;

/**
 * Sucht zu einem Begriff den nächstfolgenden Zahlenwert (max. 60 Zeichen entfernt),
 * z. B. "Kälteleistung Q0 ......... 412,5 kW".
 */
export function findeWert(text: string, synonyme: string[], einheit: string): string | null {
  for (const s of synonyme) {
    const re = new RegExp(String.raw`(?:^|[^\p{L}])${escapeRegex(s)}(?![\p{L}])[^\n\d+-]{0,60}?(${ZAHL})(?:\s*(?:-|bis|…|/)\s*(${ZAHL}))?`, "iu");
    const m = re.exec(text);
    if (m) {
      let wert = m[1].trim();
      if (m[2]) wert += ` / ${m[2].trim()}`;
      return einheit ? wert : wert;
    }
  }
  return null;
}

function findeTextwert(text: string, synonyme: string[]): string | null {
  for (const s of synonyme) {
    const re = new RegExp(String.raw`${escapeRegex(s)}\s*[:=]\s*([^\n]{1,40})`, "iu");
    const m = re.exec(text);
    if (m) return m[1].trim();
  }
  return null;
}

/** Offline-Auslesen aus dem reinen PDF-Text (ohne KI). */
export function extrahiereAusText(datei: string, text: string, vorlagen: Vorlage[]): ExtraktionsErgebnis {
  const vorlage = erkenneVorlage(text, vorlagen);
  const werte: ExtrahierterWert[] = [];
  for (const p of vorlage.parameter) {
    const numerisch = p.einheit !== "";
    const wert = numerisch ? findeWert(text, p.synonyme, p.einheit) : findeTextwert(text, p.synonyme);
    if (wert) werte.push({ key: p.key, label: p.label, wert, einheit: p.einheit });
  }
  const hersteller = BEKANNTE_HERSTELLER.find((h) => new RegExp(String.raw`(?<![\p{L}])${escapeRegex(h)}(?![\p{L}])`, "iu").test(text)) ?? "";
  const typ = findeTextwert(text, ["Typ", "Type", "Modell", "Model", "Bezeichnung"]) ?? "";
  const hinweise = [
    "Werte wurden ohne KI aus dem PDF-Text gelesen. Bitte jeden Wert gegen das Datenblatt prüfen.",
  ];
  if (!text.trim()) hinweise.push("Das PDF enthält keinen auslesbaren Text (evtl. ein Scan). Mit KI-Auslesen erneut versuchen.");
  return {
    datei,
    methode: "text",
    vorlageId: vorlage.id,
    hersteller,
    typ,
    kurzbeschreibung: "",
    werte,
    hinweise,
  };
}

/** Baut aus einem (ggf. vom Anwender korrigierten) Ergebnis eine LV-Position. */
export function positionAusErgebnis(
  e: ExtraktionsErgebnis,
  vorlagen: Vorlage[],
  optionen: { menge: number; leitfabrikat: boolean },
): LVPosition {
  const vorlage = findeVorlage(vorlagen, e.vorlageId);
  const technischeDaten: TechParam[] = [];
  const genutzt = new Set<string>();
  for (const p of vorlage.parameter) {
    const w = e.werte.find((x) => x.key === p.key);
    if (w) genutzt.add(w.key);
    technischeDaten.push(
      neuerParam({ key: p.key, label: p.label, einheit: w?.einheit || p.einheit, sollwert: w?.wert ?? "", bieterfeld: true }),
    );
  }
  // Zusätzliche Werte, die die Vorlage nicht kennt, hinten anhängen.
  for (const w of e.werte) {
    if (genutzt.has(w.key)) continue;
    technischeDaten.push(neuerParam({ key: w.key, label: w.label, einheit: w.einheit, sollwert: w.wert, bieterfeld: true }));
  }
  // Leere Vorlagenwerte ohne Datenblattwert entfernen, damit das LV nicht überladen wird.
  const gefuellt = technischeDaten.filter((t) => t.sollwert !== "");
  const kurz = e.kurzbeschreibung?.trim() || vorlage.kurztext;
  return neuePosition({
    kurztext: kurz,
    langtext: vorlage.langtext,
    einheit: vorlage.einheit,
    menge: optionen.menge,
    vergabe: optionen.leitfabrikat && e.hersteller ? "leitfabrikat" : "neutral",
    leitfabrikat: e.hersteller ? { hersteller: e.hersteller, typ: e.typ } : undefined,
    technischeDaten: gefuellt.length ? gefuellt : technischeDaten,
    quelle: e.datei,
    vorlageId: vorlage.id,
  });
}
