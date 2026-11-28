// Datenmodell eines Leistungsverzeichnisses (LV).
// Aufbau angelehnt an übliche Ausschreibungs-LVs: Titel/Untertitel (Gruppen)
// mit Ordnungszahlen (OZ) wie 1 / 1.01 / 1.01.02 und Positionen wie 1.01.02.010.

export type Einheit = string; // z. B. "Stk", "psch", "m", "m²", "kg", "h"

/** Ein technischer Kennwert einer Position, z. B. "Kälteleistung Q0 (400 kW)". */
export interface TechParam {
  id: string;
  /** Schlüssel aus der Vorlage (z. B. "q0"), frei bei eigenen Kennwerten. */
  key: string;
  label: string;
  /** Vorgabe des Planers (Sollwert). Leer = nur Bieterangabe. */
  sollwert: string;
  einheit: string;
  /** Leerfeld "......" für die Bieterangabe drucken. */
  bieterfeld: boolean;
}

export type PositionsArt = "normal" | "bedarf" | "wahl" | "pauschal";

export type VergabeModus =
  /** Herstellerneutral: Bieter trägt Hersteller und Typ ein. */
  | "neutral"
  /** Leitfabrikat "oder gleichwertig", Bieter nennt angebotenes Fabrikat. */
  | "leitfabrikat";

export interface Fabrikat {
  hersteller: string;
  typ: string;
}

export interface LVPosition {
  kind: "position";
  id: string;
  kurztext: string;
  langtext: string;
  menge: number;
  einheit: Einheit;
  /** Einheitspreis (optional, für Kostenschätzung des Planers). */
  ep?: number;
  art: PositionsArt;
  vergabe: VergabeModus;
  leitfabrikat?: Fabrikat;
  technischeDaten: TechParam[];
  /** Herkunft, z. B. Dateiname des Datenblatts. */
  quelle?: string;
  vorlageId?: string;
}

export interface LVGruppe {
  kind: "gruppe";
  id: string;
  titel: string;
  /** Optionaler Vortext zum Titel. */
  vortext?: string;
  kinder: LVKnoten[];
}

export type LVKnoten = LVGruppe | LVPosition;

export interface TextBlock {
  id: string;
  titel: string;
  text: string;
}

export interface ProjektMeta {
  projekt: string;
  lvBezeichnung: string;
  bauherr: string;
  planer: string;
  datum: string; // ISO yyyy-mm-dd
  waehrung: string;
  mwstSatz: number; // Prozent
}

export interface NummerierungsSchema {
  /** Stellen je Gruppenebene ab Ebene 2 (Ebene 1 ohne führende Null). */
  gruppenStellen: number;
  /** Stellen der Positionsnummer. */
  positionsStellen: number;
  /** Schrittweite der Positionsnummer, z. B. 10 → 010, 020, 030. */
  positionsSchritt: number;
}

export interface LVProjekt {
  version: 1;
  meta: ProjektMeta;
  nummerierung: NummerierungsSchema;
  vorbemerkungen: TextBlock[];
  wurzel: LVKnoten[];
}

let zaehler = 0;
export function neueId(prefix = "n"): string {
  zaehler += 1;
  return `${prefix}_${Date.now().toString(36)}_${zaehler.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function leeresProjekt(): LVProjekt {
  return {
    version: 1,
    meta: {
      projekt: "Neues Projekt",
      lvBezeichnung: "Leistungsverzeichnis Kältetechnik",
      bauherr: "",
      planer: "",
      datum: new Date().toISOString().slice(0, 10),
      waehrung: "EUR",
      mwstSatz: 19,
    },
    nummerierung: { gruppenStellen: 2, positionsStellen: 3, positionsSchritt: 10 },
    vorbemerkungen: [
      {
        id: neueId("vb"),
        titel: "Allgemeine Vorbemerkungen",
        text:
          "Das Leistungsverzeichnis ist vollständig auszufüllen. Alle Positionen verstehen sich " +
          "inklusive Lieferung, Montage und betriebsfertiger Inbetriebnahme, sofern nicht anders beschrieben.",
      },
    ],
    wurzel: [],
  };
}

export function neueGruppe(titel = "Neuer Titel"): LVGruppe {
  return { kind: "gruppe", id: neueId("g"), titel, kinder: [] };
}

export function neuePosition(partial: Partial<LVPosition> = {}): LVPosition {
  return {
    kind: "position",
    id: neueId("p"),
    kurztext: "Neue Position",
    langtext: "",
    menge: 1,
    einheit: "Stk",
    art: "normal",
    vergabe: "neutral",
    technischeDaten: [],
    ...partial,
  };
}

export function neuerParam(partial: Partial<TechParam> = {}): TechParam {
  return {
    id: neueId("t"),
    key: "",
    label: "",
    sollwert: "",
    einheit: "",
    bieterfeld: true,
    ...partial,
  };
}
