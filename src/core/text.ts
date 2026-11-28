// Druck- bzw. Exporttext einer Position (gemeinsam für PDF, Excel und GAEB).
import type { LVPosition, PositionsArt } from "./model";

export const LEERFELD = "..................................................";

export interface TextZeile {
  text: string;
  art: "normal" | "ueberschrift" | "bieter";
}

export function artBezeichnung(art: PositionsArt): string {
  switch (art) {
    case "bedarf":
      return "Bedarfsposition (ohne GB)";
    case "wahl":
      return "Wahlposition (ohne GB)";
    case "pauschal":
      return "Pauschalposition";
    default:
      return "";
  }
}

export function positionsZeilen(p: LVPosition): TextZeile[] {
  const z: TextZeile[] = [];
  if (p.art !== "normal") z.push({ text: artBezeichnung(p.art), art: "ueberschrift" });
  for (const zeile of p.langtext.split("\n")) {
    if (zeile.trim()) z.push({ text: zeile, art: "normal" });
  }

  if (p.vergabe === "leitfabrikat" && p.leitfabrikat?.hersteller) {
    const lf = p.leitfabrikat;
    z.push({ text: `Leitfabrikat: ${lf.hersteller}${lf.typ ? `, Typ ${lf.typ}` : ""} oder gleichwertig`, art: "normal" });
    z.push({ text: `Angebotenes Fabrikat: ${LEERFELD}`, art: "bieter" });
    z.push({ text: `Angebotener Typ: ${LEERFELD}`, art: "bieter" });
  } else {
    z.push({ text: `Hersteller: ${LEERFELD}`, art: "bieter" });
    z.push({ text: `Typ: ${LEERFELD}`, art: "bieter" });
  }

  if (p.technischeDaten.length) {
    z.push({ text: "Technische Daten:", art: "ueberschrift" });
    for (const t of p.technischeDaten) {
      const einheit = t.einheit ? ` ${t.einheit}` : "";
      if (t.bieterfeld) {
        const soll = t.sollwert ? ` (${t.sollwert}${einheit})` : "";
        z.push({ text: `${t.label}:${soll} ${LEERFELD.slice(0, 30)}${einheit}`, art: "bieter" });
      } else {
        z.push({ text: `${t.label}: ${t.sollwert}${einheit}`, art: "normal" });
      }
    }
  }
  return z;
}

export function positionsVolltext(p: LVPosition): string {
  return positionsZeilen(p)
    .map((z) => z.text)
    .join("\n");
}
