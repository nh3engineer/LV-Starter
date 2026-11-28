import type { Draft } from "immer";
import { useEffect, useMemo, useRef, useState } from "react";
import { lvAlsExcel } from "../core/exportExcel";
import { lvAlsGaebX83 } from "../core/exportGaeb";
import { lvAlsHtml } from "../core/exportHtml";
import { positionAusErgebnis } from "../core/extraktion";
import { leeresProjekt, neueGruppe, neueId, neuePosition, type LVGruppe, type LVKnoten, type LVPosition } from "../core/model";
import { dupliziere, einfuegen, einfuegenNach, entferne, finde, formatEuro, nummeriere, summe, verschiebe, verschiebeHochRunter } from "../core/tree";
import { STANDARD_VORLAGEN, type Vorlage } from "../core/vorlagen";
import { Baum, type Ablage } from "./Baum";
import { EinstellungenDialog, ImportDialog, type ImportAuswahl } from "./Dialoge";
import { GruppeEditor, PositionEditor, ProjektEditor } from "./Editoren";
import {
  dateiname,
  druckeHtml,
  herunterladen,
  ladeEigeneVorlagen,
  ladeEinstellungen,
  pruefeProjekt,
  speichereEigeneVorlagen,
  speichereEinstellungen,
} from "./speicher";
import { useProjekt } from "./useProjekt";
import { dateienAusGoogleDrive, GOOGLE_STANDARD, googleKonfiguriert, googleVorladen, type GoogleZugang } from "./googleDrive";

const EINHEITEN = ["Stk", "psch", "m", "m²", "m³", "kg", "t", "h", "St", "lfm", "Satz"];

export function App() {
  const { projekt, aendern, ersetzen, rueckgaengig, wiederholen, kannZurueck, kannVor } = useProjekt();
  const [auswahl, setAuswahl] = useState<string | null>(null);
  const [zugeklappt, setZugeklappt] = useState<Set<string>>(new Set());
  const [einstellungen, setEinstellungen] = useState(ladeEinstellungen);
  const [eigeneVorlagen, setEigeneVorlagen] = useState<Vorlage[]>(ladeEigeneVorlagen);
  const [zeigeEinstellungen, setZeigeEinstellungen] = useState(false);
  const [importDateien, setImportDateien] = useState<File[] | null>(null);
  const [mitPreisen, setMitPreisen] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [exportOffen, setExportOffen] = useState(false);
  const pdfInput = useRef<HTMLInputElement>(null);
  const projektInput = useRef<HTMLInputElement>(null);

  const google: GoogleZugang = {
    clientId: einstellungen.googleClientId || GOOGLE_STANDARD.clientId,
    apiKey: einstellungen.googleApiKey || GOOGLE_STANDARD.apiKey,
  };
  const [driveLaedt, setDriveLaedt] = useState(false);
  useEffect(() => googleVorladen(google), [google.clientId, google.apiKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const ausGoogleDrive = async () => {
    if (!googleKonfiguriert(google)) {
      setMeldung("Google Drive ist noch nicht eingerichtet. Bitte Client-ID und API-Schlüssel in den Einstellungen eintragen.");
      setZeigeEinstellungen(true);
      return;
    }
    setDriveLaedt(true);
    try {
      const dateien = await dateienAusGoogleDrive(google);
      if (dateien.length) setImportDateien(dateien);
    } catch (e) {
      setMeldung((e as Error).message);
    } finally {
      setDriveLaedt(false);
    }
  };

  const vorlagen = useMemo(() => [...eigeneVorlagen, ...STANDARD_VORLAGEN], [eigeneVorlagen]);
  const nummern = useMemo(() => nummeriere(projekt.wurzel, projekt.nummerierung), [projekt]);
  const oz = useMemo(() => new Map(nummern.map((n) => [n.knoten.id, n.oz])), [nummern]);
  const gruppen = useMemo(
    () => nummern.filter((n) => n.knoten.kind === "gruppe").map((n) => ({ gruppe: n.knoten as LVGruppe, oz: n.oz })),
    [nummern],
  );
  const gewaehlt = auswahl ? finde(projekt.wurzel, auswahl)?.knoten ?? null : null;

  useEffect(() => {
    if (!meldung) return;
    const t = setTimeout(() => setMeldung(null), 6000);
    return () => clearTimeout(t);
  }, [meldung]);

  // Tastenkürzel: Strg+Z / Strg+Y / Strg+S
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      const imFeld = (e.target as HTMLElement)?.closest?.("input, textarea");
      if (k === "s") {
        e.preventDefault();
        projektSpeichern();
      } else if (!imFeld && k === "z" && !e.shiftKey) {
        e.preventDefault();
        rueckgaengig();
      } else if (!imFeld && (k === "y" || (k === "z" && e.shiftKey))) {
        e.preventDefault();
        wiederholen();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const wurzel = (d: Draft<typeof projekt>) => d.wurzel as LVKnoten[];

  /** Zielgruppe für neue Einträge: gewählte Gruppe oder Gruppe der gewählten Position. */
  const zielGruppe = (): string | null => {
    if (!gewaehlt) return null;
    if (gewaehlt.kind === "gruppe") return gewaehlt.id;
    return nummern.find((n) => n.knoten.id === gewaehlt.id)?.elternId ?? null;
  };

  const neuerTitel = (unter: boolean) => {
    const g = neueGruppe(unter ? "Neuer Untertitel" : "Neuer Titel");
    aendern((d) => {
      if (unter && gewaehlt?.kind === "gruppe") einfuegen(wurzel(d), g, gewaehlt.id);
      else if (gewaehlt) {
        // Neuer Titel auf gleicher Ebene hinter dem gewählten Titel bzw. dessen Titel.
        const basis = gewaehlt.kind === "gruppe" ? gewaehlt.id : zielGruppe();
        if (basis) einfuegenNach(wurzel(d), g, basis);
        else wurzel(d).push(g);
      } else wurzel(d).push(g);
    });
    setAuswahl(g.id);
  };

  const neueEinzelPosition = () => {
    const p = neuePosition();
    aendern((d) => {
      if (gewaehlt?.kind === "position") einfuegenNach(wurzel(d), p, gewaehlt.id);
      else einfuegen(wurzel(d), p, zielGruppe());
    });
    setAuswahl(p.id);
  };

  const loeschen = () => {
    if (!gewaehlt) return;
    const n = gewaehlt.kind === "gruppe" ? `den Titel „${gewaehlt.titel}“ mit allen Einträgen` : "diese Position";
    if (gewaehlt.kind === "gruppe" && gewaehlt.kinder.length && !confirm(`Willst du ${n} löschen?`)) return;
    aendern((d) => void entferne(wurzel(d), gewaehlt.id));
    setAuswahl(null);
  };

  const duplizieren = () => {
    if (!gewaehlt) return;
    const kopie = dupliziere(gewaehlt, neueId);
    aendern((d) => einfuegenNach(wurzel(d), kopie, gewaehlt.id));
    setAuswahl(kopie.id);
  };

  const verschieben = (id: string, zielId: string, lage: Ablage) => aendern((d) => void verschiebe(wurzel(d), id, zielId, lage));

  const aendereKnoten =
    <T extends LVKnoten>(id: string) =>
    (fn: (k: Draft<T>) => void, feld?: string) =>
      aendern(
        (d) => {
          const f = finde(wurzel(d), id);
          if (f) fn(f.knoten as Draft<T>);
        },
        feld ? `${id}.${feld}` : undefined,
      );

  const importUebernehmen = (auswahl: ImportAuswahl[]) => {
    // Positionen und neue Titel vorab bauen, damit die Änderung selbst rein bleibt.
    const neueTitel = new Map<string, LVGruppe>();
    const plan = auswahl.map((a) => {
      const pos = positionAusErgebnis(a.ergebnis, vorlagen, { menge: a.menge, leitfabrikat: a.leitfabrikat });
      let ziel = a.ziel;
      if (ziel.startsWith("neu:")) {
        const titel = ziel.slice(4);
        if (!neueTitel.has(titel)) neueTitel.set(titel, neueGruppe(titel));
        ziel = neueTitel.get(titel)!.id;
      }
      return { pos, ziel };
    });
    aendern((d) => {
      for (const g of neueTitel.values()) wurzel(d).push(structuredClone(g));
      for (const { pos, ziel } of plan) einfuegen(wurzel(d), structuredClone(pos), ziel);
    });
    if (plan.length) setAuswahl(plan[plan.length - 1].pos.id);
    setMeldung(`${plan.length} Position(en) übernommen.`);
  };

  const alsVorlageSpeichern = (p: LVPosition) => {
    const name = prompt("Name der Vorlage:", p.kurztext);
    if (!name) return;
    const v: Vorlage = {
      id: `eigen_${neueId("v")}`,
      name,
      titelVorschlag: gruppen.find((g) => g.gruppe.id === zielGruppe())?.gruppe.titel ?? "Sonstiges",
      erkennung: [],
      kurztext: p.kurztext,
      langtext: p.langtext,
      einheit: p.einheit,
      parameter: p.technischeDaten.map((t) => ({ key: t.key || t.label.toLowerCase().replace(/\W+/g, "_"), label: t.label, einheit: t.einheit, synonyme: [t.label] })),
      eigene: true,
    };
    const neu = [v, ...eigeneVorlagen];
    setEigeneVorlagen(neu);
    speichereEigeneVorlagen(neu);
    setMeldung(`Vorlage „${name}“ gespeichert.`);
  };

  function projektSpeichern() {
    herunterladen(new Blob([JSON.stringify(projekt, null, 2)], { type: "application/json" }), dateiname(projekt, ".lvp.json"));
  }

  const projektOeffnen = async (f: File) => {
    try {
      const p = pruefeProjekt(JSON.parse(await f.text()));
      ersetzen(p);
      setAuswahl(null);
      setMeldung(`„${f.name}“ geöffnet.`);
    } catch (e) {
      setMeldung((e as Error).message);
    }
  };

  const exportiere = async (art: "pdf" | "excel" | "gaeb") => {
    setExportOffen(false);
    if (art === "pdf") druckeHtml(lvAlsHtml(projekt, { mitPreisen }));
    if (art === "excel") herunterladen(await lvAlsExcel(projekt, mitPreisen), dateiname(projekt, ".xlsx"));
    if (art === "gaeb") {
      const { xml, warnungen } = lvAlsGaebX83(projekt);
      herunterladen(new Blob([xml], { type: "application/xml" }), dateiname(projekt, ".X83"));
      setMeldung(warnungen.length ? `GAEB exportiert. Hinweise: ${warnungen.join(" ")}` : "GAEB X83 exportiert.");
    }
  };

  return (
    <div className="app">
      <header className="leiste">
        <div className="marke">LV-Starter</div>
        <button
          onClick={() => {
            if (confirm("Neues, leeres LV anlegen? Nicht gespeicherte Änderungen bleiben über „Rückgängig“ erreichbar.")) {
              ersetzen(leeresProjekt());
              setAuswahl(null);
            }
          }}
        >
          Neu
        </button>
        <button onClick={() => projektInput.current?.click()}>Öffnen</button>
        <button onClick={projektSpeichern} title="Strg+S">
          Speichern
        </button>
        <span className="trenner" />
        <button disabled={!kannZurueck} onClick={rueckgaengig} title="Strg+Z">
          ↶
        </button>
        <button disabled={!kannVor} onClick={wiederholen} title="Strg+Y">
          ↷
        </button>
        <span className="trenner" />
        <button className="primaer" onClick={() => pdfInput.current?.click()}>
          Datenblätter importieren
        </button>
        <button onClick={ausGoogleDrive} disabled={driveLaedt} title="PDF-Datenblätter direkt aus Google Drive laden">
          {driveLaedt ? "Google Drive …" : "Aus Google Drive"}
        </button>
        <div className="menue">
          <button onClick={() => setExportOffen((x) => !x)}>Export ▾</button>
          {exportOffen && (
            <div className="menue-liste" onMouseLeave={() => setExportOffen(false)}>
              <button onClick={() => exportiere("pdf")}>PDF / Drucken</button>
              <button onClick={() => exportiere("excel")}>Excel (.xlsx)</button>
              <button onClick={() => exportiere("gaeb")}>GAEB X83 (Beta)</button>
            </div>
          )}
        </div>
        <label className="check klein-text">
          <input type="checkbox" checked={mitPreisen} onChange={(e) => setMitPreisen(e.target.checked)} />
          Preise anzeigen
        </label>
        <span className="platz" />
        <button onClick={() => setZeigeEinstellungen(true)}>Einstellungen</button>
        <input
          ref={pdfInput}
          type="file"
          accept="application/pdf"
          multiple
          hidden
          onChange={(e) => {
            const f = Array.from(e.target.files ?? []);
            if (f.length) setImportDateien(f);
            e.target.value = "";
          }}
        />
        <input
          ref={projektInput}
          type="file"
          accept=".json,.lvp.json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) projektOeffnen(f);
            e.target.value = "";
          }}
        />
      </header>

      <main
        className="haupt"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          const f = Array.from(e.dataTransfer.files).filter((x) => x.type === "application/pdf" || x.name.toLowerCase().endsWith(".pdf"));
          if (f.length) {
            e.preventDefault();
            setImportDateien(f);
          }
        }}
      >
        <aside className="links">
          <div className="werkzeuge">
            <button onClick={() => neuerTitel(false)}>+ Titel</button>
            <button disabled={gewaehlt?.kind !== "gruppe"} onClick={() => neuerTitel(true)}>
              + Untertitel
            </button>
            <button onClick={neueEinzelPosition}>+ Position</button>
            <span className="platz" />
            <button disabled={!gewaehlt} onClick={() => aendern((d) => verschiebeHochRunter(wurzel(d), auswahl!, -1))} aria-label="Nach oben">
              ↑
            </button>
            <button disabled={!gewaehlt} onClick={() => aendern((d) => verschiebeHochRunter(wurzel(d), auswahl!, 1))} aria-label="Nach unten">
              ↓
            </button>
            <button disabled={!gewaehlt} onClick={duplizieren} title="Duplizieren">
              ⧉
            </button>
            <button className="gefahr" disabled={!gewaehlt} onClick={loeschen} title="Löschen">
              🗑
            </button>
          </div>
          <Baum
            projekt={projekt}
            auswahl={auswahl}
            onAuswahl={setAuswahl}
            onVerschieben={verschieben}
            zugeklappt={zugeklappt}
            onKlappen={(id) =>
              setZugeklappt((z) => {
                const n = new Set(z);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              })
            }
            mitPreisen={mitPreisen}
          />
          <div className="summe">
            {nummern.filter((n) => n.knoten.kind === "position").length} Positionen
            {mitPreisen ? ` · Summe netto ${formatEuro(summe(projekt.wurzel))} ${projekt.meta.waehrung}` : ""}
          </div>
        </aside>

        <section className="rechts">
          {!gewaehlt && <ProjektEditor projekt={projekt} aendern={aendern} />}
          {gewaehlt?.kind === "gruppe" && (
            <GruppeEditor
              key={gewaehlt.id}
              gruppe={gewaehlt}
              oz={oz.get(gewaehlt.id) ?? ""}
              aendereGruppe={aendereKnoten<LVGruppe>(gewaehlt.id)}
              mitPreisen={mitPreisen}
              waehrung={projekt.meta.waehrung}
            />
          )}
          {gewaehlt?.kind === "position" && (
            <PositionEditor
              key={gewaehlt.id}
              position={gewaehlt}
              oz={oz.get(gewaehlt.id) ?? ""}
              vorlagen={vorlagen}
              aenderePosition={aendereKnoten<LVPosition>(gewaehlt.id)}
              alsVorlageSpeichern={alsVorlageSpeichern}
              mitPreisen={mitPreisen}
              waehrung={projekt.meta.waehrung}
            />
          )}
        </section>
      </main>

      <datalist id="einheiten">
        {EINHEITEN.map((e) => (
          <option key={e} value={e} />
        ))}
      </datalist>

      {meldung && (
        <div className="meldung" role="status" onClick={() => setMeldung(null)}>
          {meldung}
        </div>
      )}
      {zeigeEinstellungen && (
        <EinstellungenDialog
          einstellungen={einstellungen}
          onSpeichern={(e) => {
            setEinstellungen(e);
            speichereEinstellungen(e);
          }}
          onSchliessen={() => setZeigeEinstellungen(false)}
        />
      )}
      {importDateien && (
        <ImportDialog
          dateien={importDateien}
          vorlagen={vorlagen}
          gruppen={gruppen}
          einstellungen={einstellungen}
          onUebernehmen={importUebernehmen}
          onSchliessen={() => setImportDateien(null)}
        />
      )}
    </div>
  );
}
