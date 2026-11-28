// Bearbeitungsbereiche für Projekt, Titel und Positionen.
import type { Draft } from "immer";
import { neueId, neuerParam, type LVGruppe, type LVPosition, type LVProjekt, type PositionsArt } from "../core/model";
import { formatEuro, positionsBetrag, summe } from "../core/tree";
import { positionsZeilen } from "../core/text";
import { findeVorlage, type Vorlage } from "../core/vorlagen";

type Aendern = (fn: (d: Draft<LVProjekt>) => void, feld?: string) => void;

function Feld(props: { label: string; children: React.ReactNode; breit?: boolean }) {
  return (
    <label className={`feld ${props.breit ? "breit" : ""}`}>
      <span>{props.label}</span>
      {props.children}
    </label>
  );
}

function zahl(s: string): number | undefined {
  const t = s.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export function ProjektEditor({ projekt, aendern }: { projekt: LVProjekt; aendern: Aendern }) {
  const m = projekt.meta;
  const setMeta = (k: keyof LVProjekt["meta"], v: string | number) =>
    aendern((d) => {
      (d.meta as Record<string, unknown>)[k] = v;
    }, `meta.${k}`);
  return (
    <div className="editor">
      <h2>Projektdaten</h2>
      <div className="raster">
        <Feld label="Projekt">
          <input value={m.projekt} onChange={(e) => setMeta("projekt", e.target.value)} />
        </Feld>
        <Feld label="LV-Bezeichnung">
          <input value={m.lvBezeichnung} onChange={(e) => setMeta("lvBezeichnung", e.target.value)} />
        </Feld>
        <Feld label="Bauherr / Auftraggeber">
          <textarea rows={3} value={m.bauherr} onChange={(e) => setMeta("bauherr", e.target.value)} />
        </Feld>
        <Feld label="Aufgestellt von (Planer)">
          <textarea rows={3} value={m.planer} onChange={(e) => setMeta("planer", e.target.value)} />
        </Feld>
        <Feld label="Datum">
          <input type="date" value={m.datum} onChange={(e) => setMeta("datum", e.target.value)} />
        </Feld>
        <Feld label="MwSt.-Satz %">
          <input
            inputMode="decimal"
            value={String(m.mwstSatz).replace(".", ",")}
            onChange={(e) => setMeta("mwstSatz", zahl(e.target.value) ?? 0)}
          />
        </Feld>
      </div>

      <h3>Nummerierung</h3>
      <div className="raster drei">
        <Feld label="Stellen je Untertitel">
          <select
            value={projekt.nummerierung.gruppenStellen}
            onChange={(e) => aendern((d) => void (d.nummerierung.gruppenStellen = Number(e.target.value)))}
          >
            <option value={1}>1 (1.1)</option>
            <option value={2}>2 (1.01)</option>
          </select>
        </Feld>
        <Feld label="Stellen Position">
          <select
            value={projekt.nummerierung.positionsStellen}
            onChange={(e) => aendern((d) => void (d.nummerierung.positionsStellen = Number(e.target.value)))}
          >
            <option value={2}>2 (.10)</option>
            <option value={3}>3 (.010)</option>
            <option value={4}>4 (.0010)</option>
          </select>
        </Feld>
        <Feld label="Schrittweite Position">
          <select
            value={projekt.nummerierung.positionsSchritt}
            onChange={(e) => aendern((d) => void (d.nummerierung.positionsSchritt = Number(e.target.value)))}
          >
            <option value={1}>1</option>
            <option value={5}>5</option>
            <option value={10}>10</option>
          </select>
        </Feld>
      </div>

      <h3>Vorbemerkungen</h3>
      {projekt.vorbemerkungen.map((v, i) => (
        <div key={v.id} className="block">
          <div className="block-kopf">
            <input
              value={v.titel}
              onChange={(e) => aendern((d) => void (d.vorbemerkungen[i].titel = e.target.value), `vb.${v.id}.t`)}
            />
            <button
              className="klein"
              disabled={i === 0}
              onClick={() => aendern((d) => void d.vorbemerkungen.splice(i - 1, 0, d.vorbemerkungen.splice(i, 1)[0]))}
            >
              ↑
            </button>
            <button className="klein gefahr" onClick={() => aendern((d) => void d.vorbemerkungen.splice(i, 1))}>
              Entfernen
            </button>
          </div>
          <textarea
            rows={5}
            value={v.text}
            onChange={(e) => aendern((d) => void (d.vorbemerkungen[i].text = e.target.value), `vb.${v.id}.x`)}
          />
        </div>
      ))}
      <button
        onClick={() =>
          aendern((d) => void d.vorbemerkungen.push({ id: neueId("vb"), titel: "Neuer Abschnitt", text: "" }))
        }
      >
        + Abschnitt
      </button>
    </div>
  );
}

export function GruppeEditor(props: {
  gruppe: LVGruppe;
  oz: string;
  aendereGruppe: (fn: (g: Draft<LVGruppe>) => void, feld?: string) => void;
  mitPreisen: boolean;
  waehrung: string;
}) {
  const { gruppe: g, aendereGruppe } = props;
  return (
    <div className="editor">
      <h2>
        Titel <span className="oz-gross">{props.oz}</span>
      </h2>
      <div className="raster">
        <Feld label="Bezeichnung" breit>
          <input value={g.titel} autoFocus onChange={(e) => aendereGruppe((x) => void (x.titel = e.target.value), "titel")} />
        </Feld>
        <Feld label="Vortext (optional)" breit>
          <textarea
            rows={4}
            value={g.vortext ?? ""}
            onChange={(e) => aendereGruppe((x) => void (x.vortext = e.target.value), "vortext")}
          />
        </Feld>
      </div>
      <p className="hinweis">
        {g.kinder.length} Einträge
        {props.mitPreisen ? ` · Summe ${formatEuro(summe(g.kinder))} ${props.waehrung}` : ""}
      </p>
    </div>
  );
}

const ARTEN: { wert: PositionsArt; text: string }[] = [
  { wert: "normal", text: "Normalposition" },
  { wert: "pauschal", text: "Pauschal" },
  { wert: "bedarf", text: "Bedarfsposition" },
  { wert: "wahl", text: "Wahlposition" },
];

export function PositionEditor(props: {
  position: LVPosition;
  oz: string;
  vorlagen: Vorlage[];
  aenderePosition: (fn: (p: Draft<LVPosition>) => void, feld?: string) => void;
  alsVorlageSpeichern: (p: LVPosition) => void;
  mitPreisen: boolean;
  waehrung: string;
}) {
  const { position: p, aenderePosition: ap } = props;
  const vorlage = p.vorlageId ? findeVorlage(props.vorlagen, p.vorlageId) : null;

  const vorlageAnwenden = (id: string) => {
    const v = findeVorlage(props.vorlagen, id);
    ap((x) => {
      x.vorlageId = v.id;
      if (!x.langtext.trim()) x.langtext = v.langtext;
      if (!x.kurztext.trim() || x.kurztext === "Neue Position") x.kurztext = v.kurztext;
      const vorhanden = new Set(x.technischeDaten.map((t) => t.key));
      for (const vp of v.parameter) {
        if (!vorhanden.has(vp.key)) x.technischeDaten.push(neuerParam({ key: vp.key, label: vp.label, einheit: vp.einheit }));
      }
    });
  };

  return (
    <div className="editor">
      <h2>
        Position <span className="oz-gross">{props.oz}</span>
      </h2>
      <div className="raster">
        <Feld label="Kurztext" breit>
          <input value={p.kurztext} onChange={(e) => ap((x) => void (x.kurztext = e.target.value), "kurz")} />
        </Feld>
      </div>
      <div className="raster vier">
        <Feld label="Menge">
          <input
            inputMode="decimal"
            defaultValue={String(p.menge).replace(".", ",")}
            key={`m-${p.id}-${p.menge}`}
            onBlur={(e) => ap((x) => void (x.menge = zahl(e.target.value) ?? 0))}
          />
        </Feld>
        <Feld label="Einheit">
          <input list="einheiten" value={p.einheit} onChange={(e) => ap((x) => void (x.einheit = e.target.value), "einheit")} />
        </Feld>
        <Feld label="Positionsart">
          <select value={p.art} onChange={(e) => ap((x) => void (x.art = e.target.value as PositionsArt))}>
            {ARTEN.map((a) => (
              <option key={a.wert} value={a.wert}>
                {a.text}
              </option>
            ))}
          </select>
        </Feld>
        <Feld label={`EP (Kostenschätzung) ${props.waehrung}`}>
          <input
            inputMode="decimal"
            key={`ep-${p.id}-${p.ep}`}
            defaultValue={p.ep === undefined ? "" : String(p.ep).replace(".", ",")}
            onBlur={(e) => ap((x) => void (x.ep = zahl(e.target.value)))}
          />
        </Feld>
      </div>
      {props.mitPreisen && p.ep !== undefined && (
        <p className="hinweis">
          GP {formatEuro(positionsBetrag(p))} {props.waehrung}
        </p>
      )}

      <h3>Fabrikat</h3>
      <div className="raster">
        <Feld label="Vergabe">
          <select value={p.vergabe} onChange={(e) => ap((x) => void (x.vergabe = e.target.value as LVPosition["vergabe"]))}>
            <option value="neutral">Herstellerneutral (Bieter trägt ein)</option>
            <option value="leitfabrikat">Leitfabrikat „oder gleichwertig“</option>
          </select>
        </Feld>
        <div />
        <Feld label="Hersteller (aus Datenblatt)">
          <input
            value={p.leitfabrikat?.hersteller ?? ""}
            onChange={(e) =>
              ap((x) => void (x.leitfabrikat = { hersteller: e.target.value, typ: x.leitfabrikat?.typ ?? "" }), "lf.h")
            }
          />
        </Feld>
        <Feld label="Typ (aus Datenblatt)">
          <input
            value={p.leitfabrikat?.typ ?? ""}
            onChange={(e) =>
              ap((x) => void (x.leitfabrikat = { hersteller: x.leitfabrikat?.hersteller ?? "", typ: e.target.value }), "lf.t")
            }
          />
        </Feld>
      </div>
      {p.vergabe === "neutral" && p.leitfabrikat?.hersteller && (
        <p className="hinweis">Herstellerneutral: Hersteller und Typ werden nicht gedruckt, nur intern gemerkt.</p>
      )}

      <h3>Langtext</h3>
      <textarea
        className="langtext"
        rows={8}
        value={p.langtext}
        onChange={(e) => ap((x) => void (x.langtext = e.target.value), "lang")}
      />
      <div className="zeile-knoepfe">
        <label>
          Vorlage:{" "}
          <select value={p.vorlageId ?? ""} onChange={(e) => e.target.value && vorlageAnwenden(e.target.value)}>
            <option value="">– keine –</option>
            {props.vorlagen.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.eigene ? " (eigene)" : ""}
              </option>
            ))}
          </select>
        </label>
        {vorlage && (
          <button className="klein" onClick={() => ap((x) => void (x.langtext = vorlage.langtext))}>
            Langtext aus Vorlage zurücksetzen
          </button>
        )}
        <button className="klein" onClick={() => props.alsVorlageSpeichern(p)}>
          Als eigene Vorlage speichern
        </button>
      </div>

      <h3>Technische Daten</h3>
      <table className="tech">
        <thead>
          <tr>
            <th>Bezeichnung</th>
            <th>Sollwert (Vorgabe)</th>
            <th>Einheit</th>
            <th title="Leerfeld für die Bieterangabe drucken">Bieterangabe</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {p.technischeDaten.map((t, i) => (
            <tr key={t.id}>
              <td>
                <input value={t.label} onChange={(e) => ap((x) => void (x.technischeDaten[i].label = e.target.value), `t.${t.id}.l`)} />
              </td>
              <td>
                <input
                  value={t.sollwert}
                  onChange={(e) => ap((x) => void (x.technischeDaten[i].sollwert = e.target.value), `t.${t.id}.s`)}
                />
              </td>
              <td className="schmal">
                <input value={t.einheit} onChange={(e) => ap((x) => void (x.technischeDaten[i].einheit = e.target.value), `t.${t.id}.e`)} />
              </td>
              <td className="mitte">
                <input
                  type="checkbox"
                  checked={t.bieterfeld}
                  onChange={(e) => ap((x) => void (x.technischeDaten[i].bieterfeld = e.target.checked))}
                />
              </td>
              <td className="knoepfe">
                <button
                  className="klein"
                  disabled={i === 0}
                  aria-label="Nach oben"
                  onClick={() => ap((x) => void x.technischeDaten.splice(i - 1, 0, x.technischeDaten.splice(i, 1)[0]))}
                >
                  ↑
                </button>
                <button className="klein gefahr" aria-label="Entfernen" onClick={() => ap((x) => void x.technischeDaten.splice(i, 1))}>
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={() => ap((x) => void x.technischeDaten.push(neuerParam({ label: "Neuer Kennwert" })))}>+ Kennwert</button>

      <h3>Vorschau (Drucktext)</h3>
      <div className="vorschau">
        {positionsZeilen(p).map((z, i) => (
          <div key={i} className={`z ${z.art}`}>
            {z.text}
          </div>
        ))}
      </div>
      {p.quelle && <p className="hinweis">Quelle: {p.quelle}</p>}
    </div>
  );
}
