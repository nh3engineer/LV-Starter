import { describe, expect, it } from "vitest";
import { lvAlsExcel } from "../src/core/exportExcel";
import { lvAlsGaebX83 } from "../src/core/exportGaeb";
import { lvAlsHtml } from "../src/core/exportHtml";
import { erkenneVorlage, extrahiereAusText, findeWert, positionAusErgebnis } from "../src/core/extraktion";
import { leeresProjekt, neueGruppe, neueId, neuePosition, type LVKnoten } from "../src/core/model";
import { dupliziere, einfuegen, finde, nummeriere, summe, verschiebe } from "../src/core/tree";
import { positionsZeilen } from "../src/core/text";
import { STANDARD_VORLAGEN } from "../src/core/vorlagen";

function beispiel() {
  const p = leeresProjekt();
  const g1 = neueGruppe("Kälteerzeugung");
  const g11 = neueGruppe("Verdichter");
  const g111 = neueGruppe("Demontage");
  const g112 = neueGruppe("NH3-Verbundanlage");
  g111.kinder.push(neuePosition({ kurztext: "Demontage Verdichter", einheit: "psch", art: "pauschal", ep: 5000 }));
  g112.kinder.push(neuePosition({ kurztext: "Verbundsatz", menge: 2, ep: 100000 }));
  g112.kinder.push(neuePosition({ kurztext: "Ölkühler", art: "bedarf", ep: 3000 }));
  g11.kinder.push(g111, g112);
  const g12 = neueGruppe("Verflüssiger und Rückkühler");
  g12.kinder.push(neuePosition({ kurztext: "Demontage Verflüssiger" }), neuePosition({ kurztext: "Verflüssiger" }));
  g1.kinder.push(g11, g12);
  p.wurzel.push(g1, neueGruppe("Kälteverteilung"));
  return { p, g1, g11, g112, g12 };
}

describe("Ordnungszahlen", () => {
  it("nummeriert wie im Beispiel-LV", () => {
    const { p } = beispiel();
    const oz = nummeriere(p.wurzel, p.nummerierung).map((n) => n.oz);
    expect(oz).toEqual([
      "1", "1.01", "1.01.01", "1.01.01.010", "1.01.02", "1.01.02.010", "1.01.02.020",
      "1.02", "1.02.010", "1.02.020", "2",
    ]);
  });

  it("rechnet nach dem Verschieben neu", () => {
    const { p, g12, g112 } = beispiel();
    const verdichter = g112.kinder[0];
    expect(verschiebe(p.wurzel, verdichter.id, g12.id, "innen")).toBe(true);
    const n = nummeriere(p.wurzel, p.nummerierung).find((x) => x.knoten.id === verdichter.id)!;
    expect(n.oz).toBe("1.02.030");
  });

  it("verhindert das Verschieben eines Titels in sich selbst", () => {
    const { p, g1, g112 } = beispiel();
    expect(verschiebe(p.wurzel, g1.id, g112.id, "innen")).toBe(false);
    expect(p.wurzel[0].id).toBe(g1.id);
  });
});

describe("Summen", () => {
  it("lässt Bedarfspositionen aus der Summe", () => {
    const { p } = beispiel();
    expect(summe(p.wurzel)).toBe(5000 + 2 * 100000);
  });
});

describe("Baum", () => {
  it("dupliziert mit neuen IDs", () => {
    const { g112 } = beispiel();
    const k = dupliziere(g112, neueId);
    expect(k.id).not.toBe(g112.id);
    expect(k.kinder[0].id).not.toBe(g112.kinder[0].id);
    expect(k.kinder).toHaveLength(2);
  });

  it("fügt in Gruppen ein", () => {
    const { p, g12 } = beispiel();
    const pos = neuePosition();
    einfuegen(p.wurzel as LVKnoten[], pos, g12.id, 0);
    expect(finde(p.wurzel, pos.id)?.index).toBe(0);
  });
});

const DATENBLATT = `
GÜNTNER Verflüssiger Typ: GVV RX 080.2/2-L(W).E
Condenser data sheet / Datenblatt Verflüssiger
Kältemittel: R717 (NH3)
Verflüssigerleistung 412,5 kW
Verflüssigungstemperatur 45 °C
Lufteintrittstemperatur 38 °C
Luftvolumenstrom 125.400 m³/h
Anzahl Ventilatoren 8
Schallleistungspegel LwA 89 dB(A)
Übertragungsfläche 2.345,6 m²
Gewicht 3.120 kg
`;

describe("Auslesen ohne KI", () => {
  it("erkennt den Komponententyp", () => {
    expect(erkenneVorlage(DATENBLATT, STANDARD_VORLAGEN).id).toBe("verfluessiger");
  });

  it("findet Werte nach dem Begriff", () => {
    expect(findeWert(DATENBLATT, ["Verflüssigerleistung"], "kW")).toBe("412,5");
    expect(findeWert(DATENBLATT, ["Luftvolumenstrom"], "m³/h")).toBe("125.400");
  });

  it("liest ein Datenblatt aus und baut eine Position", () => {
    const e = extrahiereAusText("guentner.pdf", DATENBLATT, STANDARD_VORLAGEN);
    const w = Object.fromEntries(e.werte.map((x) => [x.key, x.wert]));
    expect(e.hersteller).toBe("Güntner");
    expect(e.typ).toContain("GVV");
    expect(w.qc).toBe("412,5");
    expect(w.tc).toBe("45");
    expect(w.tl).toBe("38");
    expect(w.ventilatoren).toBe("8");
    expect(w.schallleistung).toBe("89");
    expect(w.kaeltemittel).toContain("R717");

    const pos = positionAusErgebnis(e, STANDARD_VORLAGEN, { menge: 1, leitfabrikat: true });
    expect(pos.vergabe).toBe("leitfabrikat");
    expect(pos.technischeDaten.find((t) => t.key === "qc")?.sollwert).toBe("412,5");
    const text = positionsZeilen(pos).map((z) => z.text).join("\n");
    expect(text).toContain("Leitfabrikat: Güntner");
    expect(text).toContain("Verflüssigerleistung Qc: (412,5 kW)");
  });

  it("schreibt herstellerneutral Leerfelder", () => {
    const e = extrahiereAusText("x.pdf", DATENBLATT, STANDARD_VORLAGEN);
    const pos = positionAusErgebnis(e, STANDARD_VORLAGEN, { menge: 2, leitfabrikat: false });
    const text = positionsZeilen(pos).map((z) => z.text).join("\n");
    expect(text).toMatch(/^Hersteller: \.{10,}/m);
    expect(text).not.toContain("Güntner");
  });
});

describe("Export", () => {
  it("erzeugt Druck-HTML mit OZ und Summen", () => {
    const { p } = beispiel();
    const html = lvAlsHtml(p, { mitPreisen: true });
    expect(html).toContain("1.01.02.010");
    expect(html).toContain("205.000,00");
  });

  it("erzeugt GAEB X83 und warnt bei ungleicher Tiefe", () => {
    const { p } = beispiel();
    const { xml, warnungen } = lvAlsGaebX83(p);
    expect(xml).toContain("<DP>83</DP>");
    expect(xml).toContain('RNoPart="010"');
    expect(xml).toContain("<Provis>WithoutTotal</Provis>");
    expect(warnungen.some((w) => w.includes("Gliederungstiefen"))).toBe(true);
  });

  it("erzeugt eine Excel-Datei", async () => {
    const { p } = beispiel();
    const blob = await lvAlsExcel(p, true);
    expect(blob.size).toBeGreaterThan(4000);
  });
});

import { appIdAusClientId, googleKonfiguriert } from "../src/ui/googleDrive";

describe("Google Drive", () => {
  it("liest die Projektnummer aus der Client-ID", () => {
    expect(appIdAusClientId("123456789012-abcdef.apps.googleusercontent.com")).toBe("123456789012");
    expect(appIdAusClientId("falsch")).toBe("");
  });
  it("erkennt fehlende Zugangsdaten", () => {
    expect(googleKonfiguriert({ clientId: "", apiKey: "x" })).toBe(false);
    expect(googleKonfiguriert({ clientId: "1-a", apiKey: "x" })).toBe(true);
  });
});
