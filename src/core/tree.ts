// Baumoperationen, Ordnungszahlen (OZ) und Summen.
import type { LVGruppe, LVKnoten, LVPosition, LVProjekt, NummerierungsSchema } from "./model";

export interface NummerierterKnoten {
  knoten: LVKnoten;
  oz: string;
  ebene: number; // 1 = oberster Titel
  elternId: string | null;
}

function pad(n: number, stellen: number): string {
  return n.toString().padStart(stellen, "0");
}

/**
 * Vergibt Ordnungszahlen in Baumreihenfolge.
 * Gruppen: 1, 1.01, 1.01.02 … Positionen: <Gruppen-OZ>.010, .020 …
 * Positionen auf oberster Ebene (ohne Titel) erhalten nur die Positionsnummer.
 */
export function nummeriere(wurzel: LVKnoten[], schema: NummerierungsSchema): NummerierterKnoten[] {
  const out: NummerierterKnoten[] = [];
  const lauf = (knoten: LVKnoten[], prefix: string, ebene: number, elternId: string | null) => {
    let g = 0;
    let p = 0;
    for (const k of knoten) {
      if (k.kind === "gruppe") {
        g += 1;
        const teil = ebene === 1 ? String(g) : pad(g, schema.gruppenStellen);
        const oz = prefix ? `${prefix}.${teil}` : teil;
        out.push({ knoten: k, oz, ebene, elternId });
        lauf(k.kinder, oz, ebene + 1, k.id);
      } else {
        p += 1;
        const teil = pad(p * schema.positionsSchritt, schema.positionsStellen);
        const oz = prefix ? `${prefix}.${teil}` : teil;
        out.push({ knoten: k, oz, ebene, elternId });
      }
    }
  };
  lauf(wurzel, "", 1, null);
  return out;
}

export function ozMap(projekt: LVProjekt): Map<string, string> {
  return new Map(nummeriere(projekt.wurzel, projekt.nummerierung).map((n) => [n.knoten.id, n.oz]));
}

/** Gesamtbetrag einer Position. Bedarfs- und Wahlpositionen zählen nicht zur Summe. */
export function positionsBetrag(p: LVPosition): number {
  return (p.ep ?? 0) * p.menge;
}

export function zaehltZurSumme(p: LVPosition): boolean {
  return p.art === "normal" || p.art === "pauschal";
}

export function summe(knoten: LVKnoten[]): number {
  let s = 0;
  for (const k of knoten) {
    if (k.kind === "gruppe") s += summe(k.kinder);
    else if (zaehltZurSumme(k)) s += positionsBetrag(k);
  }
  return s;
}

export function alleGruppen(knoten: LVKnoten[]): LVGruppe[] {
  const out: LVGruppe[] = [];
  for (const k of knoten) {
    if (k.kind === "gruppe") {
      out.push(k);
      out.push(...alleGruppen(k.kinder));
    }
  }
  return out;
}

export function allePositionen(knoten: LVKnoten[]): LVPosition[] {
  const out: LVPosition[] = [];
  for (const k of knoten) {
    if (k.kind === "gruppe") out.push(...allePositionen(k.kinder));
    else out.push(k);
  }
  return out;
}

interface Fund {
  liste: LVKnoten[];
  index: number;
  knoten: LVKnoten;
}

export function finde(wurzel: LVKnoten[], id: string): Fund | null {
  for (let i = 0; i < wurzel.length; i++) {
    const k = wurzel[i];
    if (k.id === id) return { liste: wurzel, index: i, knoten: k };
    if (k.kind === "gruppe") {
      const f = finde(k.kinder, id);
      if (f) return f;
    }
  }
  return null;
}

function enthaelt(gruppe: LVKnoten, id: string): boolean {
  if (gruppe.id === id) return true;
  return gruppe.kind === "gruppe" && gruppe.kinder.some((k) => enthaelt(k, id));
}

// Die folgenden Operationen verändern den Baum direkt (für immer-Entwürfe gedacht).

export function entferne(wurzel: LVKnoten[], id: string): LVKnoten | null {
  const f = finde(wurzel, id);
  if (!f) return null;
  f.liste.splice(f.index, 1);
  return f.knoten;
}

/** Fügt einen Knoten in eine Gruppe (oder die Wurzel, wenn zielGruppeId null) ein. */
export function einfuegen(wurzel: LVKnoten[], knoten: LVKnoten, zielGruppeId: string | null, index?: number) {
  let liste = wurzel;
  if (zielGruppeId) {
    const f = finde(wurzel, zielGruppeId);
    if (!f || f.knoten.kind !== "gruppe") throw new Error("Zielgruppe nicht gefunden");
    liste = f.knoten.kinder;
  }
  const i = index === undefined ? liste.length : Math.max(0, Math.min(index, liste.length));
  liste.splice(i, 0, knoten);
}

/** Fügt einen Knoten direkt hinter einem anderen ein. */
export function einfuegenNach(wurzel: LVKnoten[], knoten: LVKnoten, nachId: string) {
  const f = finde(wurzel, nachId);
  if (!f) {
    wurzel.push(knoten);
    return;
  }
  f.liste.splice(f.index + 1, 0, knoten);
}

export function verschiebeHochRunter(wurzel: LVKnoten[], id: string, richtung: -1 | 1) {
  const f = finde(wurzel, id);
  if (!f) return;
  const j = f.index + richtung;
  if (j < 0 || j >= f.liste.length) return;
  [f.liste[f.index], f.liste[j]] = [f.liste[j], f.liste[f.index]];
}

/**
 * Verschiebt einen Knoten relativ zu einem Ziel (Drag & Drop).
 * "innen" legt ihn als letztes Kind in eine Zielgruppe.
 */
export function verschiebe(
  wurzel: LVKnoten[],
  id: string,
  zielId: string,
  lage: "vor" | "nach" | "innen",
): boolean {
  if (id === zielId) return false;
  const quelle = finde(wurzel, id);
  if (!quelle) return false;
  if (enthaelt(quelle.knoten, zielId)) return false; // nicht in sich selbst verschieben
  const ziel = finde(wurzel, zielId);
  if (!ziel) return false;
  if (lage === "innen" && ziel.knoten.kind !== "gruppe") return false;
  entferne(wurzel, id);
  const zielNeu = finde(wurzel, zielId)!;
  if (lage === "innen") (zielNeu.knoten as LVGruppe).kinder.push(quelle.knoten);
  else zielNeu.liste.splice(zielNeu.index + (lage === "nach" ? 1 : 0), 0, quelle.knoten);
  return true;
}

/** Tiefe Kopie mit neuen IDs. */
export function dupliziere<T extends LVKnoten>(k: T, neueId: (p: string) => string): T {
  const kopie = structuredClone(k) as LVKnoten;
  const neu = (n: LVKnoten) => {
    n.id = neueId(n.kind === "gruppe" ? "g" : "p");
    if (n.kind === "gruppe") n.kinder.forEach(neu);
    else n.technischeDaten.forEach((t) => (t.id = neueId("t")));
  };
  neu(kopie);
  return kopie as T;
}

export function formatEuro(betrag: number): string {
  return betrag.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatMenge(menge: number): string {
  return menge.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 3 });
}
