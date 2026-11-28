// GAEB DA XML 3.3, Datenart X83 (Angebotsaufforderung). Status: Beta.
// Bitte das Ergebnis vor dem Versand einmal in das eigene AVA-Programm einlesen.
import type { LVKnoten, LVProjekt } from "./model";
import { nummeriere } from "./tree";
import { positionsZeilen } from "./text";

function x(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function absatz(s: string): string {
  return `<p><span>${x(s)}</span></p>`;
}

export interface GaebErgebnis {
  xml: string;
  warnungen: string[];
}

function tiefe(knoten: LVKnoten[], ebene = 1): { min: number; max: number } {
  let min = Infinity;
  let max = 0;
  for (const k of knoten) {
    if (k.kind === "gruppe") {
      const t = tiefe(k.kinder, ebene + 1);
      min = Math.min(min, t.min);
      max = Math.max(max, t.max);
    } else {
      min = Math.min(min, ebene - 1);
      max = Math.max(max, ebene - 1);
    }
  }
  return { min, max };
}

export function lvAlsGaebX83(projekt: LVProjekt): GaebErgebnis {
  const warnungen: string[] = [];
  const schema = projekt.nummerierung;
  const { min, max } = tiefe(projekt.wurzel);
  if (max === 0) warnungen.push("Das LV hat keine Titel. GAEB-Programme erwarten meist mindestens eine Titelebene.");
  if (min !== Infinity && min !== max)
    warnungen.push(
      `Positionen liegen auf unterschiedlichen Gliederungstiefen (${min} bis ${max} Titelebenen). ` +
        "Nach GAEB sollten alle Positionen gleich tief liegen; manche AVA-Programme lehnen die Datei sonst ab.",
    );

  const oz = new Map(nummeriere(projekt.wurzel, schema).map((n) => [n.knoten.id, n.oz]));
  const teil = (id: string) => oz.get(id)!.split(".").pop()!;
  let idZ = 0;
  const gid = () => `ID_${(++idZ).toString().padStart(6, "0")}`;

  const body = (knoten: LVKnoten[]): string => {
    const gruppen = knoten.filter((k) => k.kind === "gruppe");
    const positionen = knoten.filter((k) => k.kind === "position");
    if (gruppen.length && positionen.length)
      warnungen.push("Ein Titel enthält sowohl Untertitel als auch Positionen. Das ist in GAEB nicht vorgesehen.");
    let s = "<BoQBody>";
    for (const k of knoten) {
      if (k.kind !== "gruppe") continue;
      s += `<BoQCtgy ID="${gid()}" RNoPart="${teil(k.id)}"><LblTx>${absatz(k.titel)}</LblTx>${body(k.kinder)}</BoQCtgy>`;
    }
    if (positionen.length) {
      s += "<Itemlist>";
      for (const p of positionen) {
        if (p.kind !== "position") continue;
        const provis = p.art === "bedarf" ? "<Provis>WithoutTotal</Provis>" : "";
        const lang = positionsZeilen(p).map((z) => absatz(z.text)).join("");
        s +=
          `<Item ID="${gid()}" RNoPart="${teil(p.id)}">` +
          provis +
          (p.art === "pauschal" ? "<LumpSumItem>Yes</LumpSumItem>" : "") +
          `<Qty>${p.menge.toFixed(3)}</Qty><QU>${x(p.einheit)}</QU>` +
          `<Description><CompleteText><DetailTxt><Text>${lang}</Text></DetailTxt>` +
          `<OutlineText><OutlTxt><TextOutlTxt>${absatz(p.kurztext)}</TextOutlTxt></OutlTxt></OutlineText></CompleteText></Description>` +
          `</Item>`;
        if (p.art === "wahl") warnungen.push(`Position ${oz.get(p.id)} ist eine Wahlposition; sie wird als normale Position übergeben.`);
      }
      s += "</Itemlist>";
    }
    return s + "</BoQBody>";
  };

  const ebenen = Math.max(max, 1);
  let bkdn = "";
  for (let e = 1; e <= ebenen; e++) {
    const len = e === 1 ? Math.max(1, String(projekt.wurzel.filter((k) => k.kind === "gruppe").length).length) : schema.gruppenStellen;
    bkdn += `<BoQBkdn><Type>BoQLevel</Type><Length>${len}</Length><Num>Yes</Num></BoQBkdn>`;
  }
  bkdn += `<BoQBkdn><Type>Item</Type><Length>${schema.positionsStellen}</Length><Num>Yes</Num></BoQBkdn>`;

  const m = projekt.meta;
  if (projekt.vorbemerkungen.length)
    warnungen.push("Vorbemerkungen werden in dieser Version nicht in die GAEB-Datei übernommen. Bitte im AVA-Programm ergänzen oder als PDF beilegen.");
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<GAEB xmlns="http://www.gaeb.de/GAEB_DA_XML/DA83/3.3">` +
    `<GAEBInfo><Version>3.3</Version><VersDate>2021-05</VersDate><Date>${new Date().toISOString().slice(0, 10)}</Date>` +
    `<ProgSystem>LV-Starter</ProgSystem></GAEBInfo>` +
    `<PrjInfo><NamePrj>${x(m.projekt)}</NamePrj><LblPrj>${x(m.projekt)}</LblPrj><Cur>${x(m.waehrung)}</Cur><CurLbl>Euro</CurLbl></PrjInfo>` +
    `<Award><DP>83</DP><AwardInfo><Cur>${x(m.waehrung)}</Cur><CurLbl>Euro</CurLbl></AwardInfo>` +
    `<BoQ ID="${gid()}"><BoQInfo><Name>${x(m.lvBezeichnung.slice(0, 20))}</Name><LblTx>${absatz(m.lvBezeichnung)}</LblTx>` +
    `<Date>${m.datum}</Date>${bkdn}</BoQInfo>${body(projekt.wurzel)}</BoQ></Award></GAEB>\n`;
  return { xml, warnungen: [...new Set(warnungen)] };
}
