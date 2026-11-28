// Excel-Export (.xlsx) mit Formeln für Gesamtpreise und Titelsummen.
import ExcelJS from "exceljs";
import type { LVKnoten, LVProjekt } from "./model";
import { nummeriere, zaehltZurSumme } from "./tree";
import { artBezeichnung, positionsVolltext } from "./text";

export async function lvAlsExcel(projekt: LVProjekt, mitPreisen: boolean): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "LV-Starter";
  const ws = wb.addWorksheet("LV", { views: [{ state: "frozen", ySplit: 4 }] });
  ws.columns = [
    { key: "oz", width: 14 },
    { key: "kurz", width: 40 },
    { key: "lang", width: 70 },
    { key: "menge", width: 10 },
    { key: "einheit", width: 8 },
    { key: "ep", width: 14 },
    { key: "gp", width: 16 },
    { key: "hinweis", width: 22 },
  ];
  const m = projekt.meta;
  ws.addRow([m.lvBezeichnung]).font = { bold: true, size: 14 };
  ws.addRow([`Projekt: ${m.projekt}`, "", `Datum: ${m.datum}`]);
  ws.addRow([]);
  const kopf = ws.addRow(["OZ", "Kurztext", "Langtext", "Menge", "Einheit", `EP ${m.waehrung}`, `GP ${m.waehrung}`, "Hinweis"]);
  kopf.font = { bold: true, color: { argb: "FFFFFFFF" } };
  kopf.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } }));

  const oz = new Map(nummeriere(projekt.wurzel, projekt.nummerierung).map((n) => [n.knoten.id, n.oz]));
  const euro = '#,##0.00 "€"';

  /** Schreibt Knoten und gibt die Zellen zurück, die zur übergeordneten Summe zählen. */
  const schreibe = (knoten: LVKnoten[], ebene: number): string[] => {
    const summenZellen: string[] = [];
    for (const k of knoten) {
      if (k.kind === "gruppe") {
        const r = ws.addRow([oz.get(k.id), k.titel]);
        r.font = { bold: true, size: ebene === 1 ? 12 : 11 };
        r.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ebene === 1 ? "FFD9E2F3" : "FFEDF1F9" } }));
        const kinder = schreibe(k.kinder, ebene + 1);
        const s = ws.addRow(["", `Summe ${oz.get(k.id)} ${k.titel}`]);
        s.font = { bold: true };
        const zelle = s.getCell("gp");
        zelle.value = { formula: kinder.length ? kinder.map((z) => `${z}`).join("+") : "0" };
        zelle.numFmt = euro;
        s.getCell("gp").border = { top: { style: "thin" } };
        summenZellen.push(zelle.address);
      } else {
        const r = ws.addRow({
          oz: oz.get(k.id),
          kurz: k.kurztext,
          lang: positionsVolltext(k),
          menge: k.menge,
          einheit: k.einheit,
          ep: mitPreisen && k.ep !== undefined ? k.ep : null,
          hinweis: artBezeichnung(k.art) || (k.quelle ? `Quelle: ${k.quelle}` : ""),
        });
        r.alignment = { vertical: "top", wrapText: true };
        r.getCell("ep").numFmt = euro;
        const gp = r.getCell("gp");
        gp.value = { formula: `${r.getCell("menge").address}*${r.getCell("ep").address}` };
        gp.numFmt = euro;
        if (zaehltZurSumme(k)) summenZellen.push(gp.address);
        else gp.font = { italic: true, color: { argb: "FF808080" } };
      }
    }
    return summenZellen;
  };
  const gesamt = schreibe(projekt.wurzel, 1);
  ws.addRow([]);
  const netto = ws.addRow(["", "Summe netto"]);
  netto.font = { bold: true };
  netto.getCell("gp").value = { formula: gesamt.length ? gesamt.join("+") : "0" };
  netto.getCell("gp").numFmt = euro;
  const mwst = ws.addRow(["", `zzgl. ${m.mwstSatz} % MwSt.`]);
  mwst.getCell("gp").value = { formula: `${netto.getCell("gp").address}*${m.mwstSatz / 100}` };
  mwst.getCell("gp").numFmt = euro;
  const brutto = ws.addRow(["", "Summe brutto"]);
  brutto.font = { bold: true };
  brutto.getCell("gp").value = { formula: `${netto.getCell("gp").address}+${mwst.getCell("gp").address}` };
  brutto.getCell("gp").numFmt = euro;

  if (projekt.vorbemerkungen.length) {
    const vb = wb.addWorksheet("Vorbemerkungen");
    vb.columns = [{ width: 30 }, { width: 110 }];
    for (const v of projekt.vorbemerkungen) {
      const r = vb.addRow([v.titel, v.text]);
      r.alignment = { vertical: "top", wrapText: true };
      r.getCell(1).font = { bold: true };
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
