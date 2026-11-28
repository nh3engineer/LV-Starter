// Druckansicht des LV als HTML (wird im Browser über "Drucken → Als PDF speichern" ausgegeben).
import type { LVGruppe, LVKnoten, LVProjekt } from "./model";
import { formatEuro, formatMenge, nummeriere, positionsBetrag, summe, zaehltZurSumme } from "./tree";
import { positionsZeilen } from "./text";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function datumDe(iso: string): string {
  const [j, m, t] = iso.split("-");
  return j && m && t ? `${t}.${m}.${j}` : iso;
}

export interface HtmlOptionen {
  /** Preise des Planers (Kostenschätzung) drucken statt leerer Preisspalten. */
  mitPreisen: boolean;
}

export function lvAlsHtml(projekt: LVProjekt, opt: HtmlOptionen = { mitPreisen: false }): string {
  const nr = nummeriere(projekt.wurzel, projekt.nummerierung);
  const oz = new Map(nr.map((n) => [n.knoten.id, n.oz]));
  const m = projekt.meta;
  const preis = (betrag: number) => (opt.mitPreisen ? formatEuro(betrag) : "....................");

  const teile: string[] = [];
  const knotenHtml = (k: LVKnoten, ebene: number) => {
    if (k.kind === "gruppe") {
      teile.push(`<h${Math.min(ebene + 1, 5)} class="titel e${ebene}"><span class="oz">${oz.get(k.id)}</span> ${esc(k.titel)}</h${Math.min(ebene + 1, 5)}>`);
      if (k.vortext) teile.push(`<p class="vortext">${esc(k.vortext).replace(/\n/g, "<br>")}</p>`);
      k.kinder.forEach((c) => knotenHtml(c, ebene + 1));
      teile.push(
        `<div class="zwsumme"><span>Summe ${oz.get(k.id)} ${esc(k.titel)}</span><span>${preis(summe(k.kinder))} ${esc(m.waehrung)}</span></div>`,
      );
    } else {
      const zeilen = positionsZeilen(k)
        .map((z) => `<div class="z ${z.art}">${esc(z.text)}</div>`)
        .join("");
      const ep = k.ep !== undefined && opt.mitPreisen ? formatEuro(k.ep) : "....................";
      const gp = zaehltZurSumme(k) ? preis(positionsBetrag(k)) : opt.mitPreisen ? `(${formatEuro(positionsBetrag(k))})` : "nur EP";
      teile.push(`<section class="pos">
  <div class="kopf"><span class="oz">${oz.get(k.id)}</span><span class="kurz">${esc(k.kurztext)}</span></div>
  <div class="lang">${zeilen}</div>
  <div class="mengen"><span>${formatMenge(k.menge)} ${esc(k.einheit)}</span><span>EP ${ep}</span><span>GP ${gp}</span></div>
</section>`);
    }
  };
  projekt.wurzel.forEach((k) => knotenHtml(k, 1));

  const vb = projekt.vorbemerkungen
    .map((v) => `<h3>${esc(v.titel)}</h3><p>${esc(v.text).replace(/\n/g, "<br>")}</p>`)
    .join("");

  const zusammenstellung = projekt.wurzel
    .filter((k): k is LVGruppe => k.kind === "gruppe")
    .map((g) => `<tr><td>${oz.get(g.id)}</td><td>${esc(g.titel)}</td><td class="r">${preis(summe(g.kinder))}</td></tr>`)
    .join("");
  const netto = summe(projekt.wurzel);
  const mwst = (netto * m.mwstSatz) / 100;

  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(m.lvBezeichnung)}</title>
<style>
  @page { size: A4; margin: 18mm 15mm 18mm 20mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5pt; color: #000; }
  .deckblatt { page-break-after: always; }
  .deckblatt h1 { font-size: 18pt; margin-top: 30mm; }
  .deckblatt table td { padding: 3px 10px 3px 0; vertical-align: top; }
  .bieterblock { margin-top: 20mm; line-height: 2.2; }
  h2, h3, h4, h5 { margin: 14px 0 6px; }
  .titel { border-bottom: 1px solid #000; padding-bottom: 2px; page-break-after: avoid; }
  .titel.e1 { font-size: 13pt; } .titel.e2 { font-size: 11.5pt; } .titel.e3 { font-size: 10.5pt; }
  .oz { display: inline-block; min-width: 26mm; font-weight: bold; }
  .pos { margin: 8px 0 12px; page-break-inside: avoid; }
  .kopf { font-weight: bold; }
  .lang { margin-left: 26mm; white-space: pre-wrap; }
  .z.ueberschrift { font-weight: bold; margin-top: 4px; }
  .z.bieter { font-style: normal; }
  .mengen { display: flex; justify-content: flex-end; gap: 12mm; margin-top: 3px; font-variant-numeric: tabular-nums; }
  .zwsumme { display: flex; justify-content: space-between; border-top: 1px solid #000; font-weight: bold; margin: 6px 0 14px; padding-top: 2px; page-break-before: avoid; }
  .vortext { margin-left: 26mm; font-style: italic; }
  table.zus { width: 100%; border-collapse: collapse; } table.zus td { padding: 3px; border-bottom: 1px solid #999; }
  .r { text-align: right; } .neu { page-break-before: always; }
</style></head><body>
<div class="deckblatt">
  <div>Leistungsbeschreibung mit Leistungsverzeichnis</div>
  <h1>${esc(m.lvBezeichnung)}</h1>
  <table>
    <tr><td>Projekt:</td><td>${esc(m.projekt)}</td></tr>
    <tr><td>Bauherr:</td><td>${esc(m.bauherr).replace(/\n/g, "<br>")}</td></tr>
    <tr><td>Aufgestellt:</td><td>${esc(m.planer).replace(/\n/g, "<br>")}</td></tr>
    <tr><td>Datum:</td><td>${datumDe(m.datum)}</td></tr>
  </table>
  <div class="bieterblock">
    Bieter: ______________________________________________<br>
    ______________________________________________________<br>
    Summe netto: .............................. ${esc(m.waehrung)}<br>
    zzgl. ${m.mwstSatz} % MwSt.: .............................. ${esc(m.waehrung)}<br>
    Summe brutto: .............................. ${esc(m.waehrung)}<br><br>
    ______________________________________________________<br>
    (Ort, Datum, rechtsverbindliche Unterschrift, Stempel)
  </div>
</div>
${vb ? `<h2>Vorbemerkungen</h2>${vb}<div class="neu"></div>` : ""}
${teile.join("\n")}
<h2 class="neu">Zusammenstellung</h2>
<table class="zus">${zusammenstellung}
  <tr><td></td><td><b>Summe netto</b></td><td class="r"><b>${preis(netto)}</b></td></tr>
  <tr><td></td><td>zzgl. ${m.mwstSatz} % MwSt.</td><td class="r">${preis(mwst)}</td></tr>
  <tr><td></td><td><b>Summe brutto</b></td><td class="r"><b>${preis(netto + mwst)}</b></td></tr>
</table>
</body></html>`;
}
