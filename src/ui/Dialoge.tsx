// Dialoge: Datenblatt-Import und Einstellungen.
import { useEffect, useRef, useState } from "react";
import { extrahiereAusText, type ExtraktionsErgebnis } from "../core/extraktion";
import { extrahiereMitKi, KI_MODELL, KiFehler } from "../core/kiExtraktion";
import type { LVGruppe } from "../core/model";
import { pdfText, zuBase64 } from "../core/pdfText";
import { findeVorlage, type Vorlage } from "../core/vorlagen";
import { GOOGLE_STANDARD } from "./googleDrive";
import type { Einstellungen } from "./speicher";

function Modal(props: { titel: string; onSchliessen: () => void; children: React.ReactNode; breit?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && props.onSchliessen();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [props]);
  return (
    <div className="modal-hg" onMouseDown={(e) => e.target === e.currentTarget && props.onSchliessen()}>
      <div className={`modal ${props.breit ? "breit" : ""}`} role="dialog" aria-label={props.titel}>
        <div className="modal-kopf">
          <h2>{props.titel}</h2>
          <button className="klein" onClick={props.onSchliessen} aria-label="Schließen">
            ✕
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

export function EinstellungenDialog(props: {
  einstellungen: Einstellungen;
  onSpeichern: (e: Einstellungen) => void;
  onSchliessen: () => void;
}) {
  const [e, setE] = useState(props.einstellungen);
  return (
    <Modal titel="Einstellungen" onSchliessen={props.onSchliessen}>
      <label className="feld breit">
        <span>Claude API-Schlüssel (für das Auslesen per KI)</span>
        <input
          type="password"
          autoComplete="off"
          placeholder="sk-ant-…"
          value={e.apiKey}
          onChange={(x) => setE({ ...e, apiKey: x.target.value.trim() })}
        />
      </label>
      <label className="check">
        <input type="checkbox" checked={e.kiVerwenden} onChange={(x) => setE({ ...e, kiVerwenden: x.target.checked })} />
        Datenblätter mit KI auslesen ({KI_MODELL}), sonst nur Text-Erkennung ohne Internet
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={e.leitfabrikatVorschlagen}
          onChange={(x) => setE({ ...e, leitfabrikatVorschlagen: x.target.checked })}
        />
        Beim Import das Fabrikat aus dem Datenblatt als Leitfabrikat „o. glw.“ vorschlagen
      </label>
      <h3 className="abschnitt">Google Drive</h3>
      <label className="feld breit">
        <span>Google OAuth Client-ID</span>
        <input
          autoComplete="off"
          placeholder={GOOGLE_STANDARD.clientId || "1234567890-abc….apps.googleusercontent.com"}
          value={e.googleClientId}
          onChange={(x) => setE({ ...e, googleClientId: x.target.value.trim() })}
        />
      </label>
      <label className="feld breit">
        <span>Google API-Schlüssel</span>
        <input
          type="password"
          autoComplete="off"
          placeholder={GOOGLE_STANDARD.apiKey ? "(vorbelegt)" : "AIza…"}
          value={e.googleApiKey}
          onChange={(x) => setE({ ...e, googleApiKey: x.target.value.trim() })}
        />
      </label>
      <p className="hinweis">
        Einmalig in der Google Cloud Console anzulegen, Anleitung in der README des Projekts. Die App bekommt nur Zugriff auf
        die Dateien, die du in der Google-Dateiauswahl ausdrücklich auswählst.
      </p>
      <h3 className="abschnitt">Datenschutz</h3>
      <p className="hinweis">
        Der Schlüssel bleibt nur in diesem Browser gespeichert. Beim KI-Auslesen wird das PDF direkt an die Claude-API von
        Anthropic geschickt, sonst verlassen keine Daten den Rechner. Einen Schlüssel gibt es unter console.anthropic.com.
      </p>
      <div className="modal-fuss">
        <button onClick={props.onSchliessen}>Abbrechen</button>
        <button
          className="primaer"
          onClick={() => {
            props.onSpeichern(e);
            props.onSchliessen();
          }}
        >
          Speichern
        </button>
      </div>
    </Modal>
  );
}

interface ImportEintrag {
  id: string;
  datei: string;
  status: "liest" | "fertig" | "fehler";
  fehler?: string;
  ergebnis?: ExtraktionsErgebnis;
  menge: number;
  /** id einer bestehenden Gruppe oder "neu:<Titel>" */
  ziel: string;
  uebernehmen: boolean;
}

export interface ImportAuswahl {
  ergebnis: ExtraktionsErgebnis;
  menge: number;
  ziel: string;
  leitfabrikat: boolean;
}

export function ImportDialog(props: {
  dateien: File[];
  vorlagen: Vorlage[];
  gruppen: { gruppe: LVGruppe; oz: string }[];
  einstellungen: Einstellungen;
  onUebernehmen: (auswahl: ImportAuswahl[]) => void;
  onSchliessen: () => void;
}) {
  const [eintraege, setEintraege] = useState<ImportEintrag[]>([]);
  const [leitfabrikat, setLeitfabrikat] = useState(props.einstellungen.leitfabrikatVorschlagen);
  const gestartet = useRef(false);
  const abbruch = useRef(new AbortController());

  const zielFuer = (vorlageId: string) => {
    const v = findeVorlage(props.vorlagen, vorlageId);
    const passend = props.gruppen.find((g) => g.gruppe.titel.trim().toLowerCase() === v.titelVorschlag.toLowerCase());
    return passend ? passend.gruppe.id : `neu:${v.titelVorschlag}`;
  };

  useEffect(() => {
    if (gestartet.current) return;
    gestartet.current = true;
    const start = props.dateien.map((f, i) => ({
      id: `${i}-${f.name}`,
      datei: f.name,
      status: "liest" as const,
      menge: 1,
      ziel: "",
      uebernehmen: true,
    }));
    setEintraege(start);
    const nutzeKi = props.einstellungen.kiVerwenden && props.einstellungen.apiKey !== "";
    props.dateien.forEach(async (f, i) => {
      const id = start[i].id;
      try {
        const daten = await f.arrayBuffer();
        let ergebnis: ExtraktionsErgebnis;
        if (nutzeKi) {
          ergebnis = await extrahiereMitKi({
            apiKey: props.einstellungen.apiKey,
            datei: f.name,
            pdfBase64: zuBase64(daten),
            vorlagen: props.vorlagen,
            signal: abbruch.current.signal,
          });
        } else {
          ergebnis = extrahiereAusText(f.name, await pdfText(daten), props.vorlagen);
          if (props.einstellungen.kiVerwenden)
            ergebnis.hinweise.push("Für genaueres Auslesen in den Einstellungen einen Claude API-Schlüssel hinterlegen.");
        }
        setEintraege((alt) =>
          alt.map((e) => (e.id === id ? { ...e, status: "fertig", ergebnis, ziel: zielFuer(ergebnis.vorlageId) } : e)),
        );
      } catch (err) {
        if (abbruch.current.signal.aborted) return;
        const text = err instanceof KiFehler ? err.message : `Die Datei konnte nicht gelesen werden (${(err as Error).message}).`;
        setEintraege((alt) => alt.map((e) => (e.id === id ? { ...e, status: "fehler", fehler: text, uebernehmen: false } : e)));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setE = (id: string, fn: (e: ImportEintrag) => ImportEintrag) =>
    setEintraege((alt) => alt.map((e) => (e.id === id ? fn(e) : e)));
  const setErg = (id: string, fn: (r: ExtraktionsErgebnis) => ExtraktionsErgebnis) =>
    setE(id, (e) => (e.ergebnis ? { ...e, ergebnis: fn(e.ergebnis) } : e));

  const schliessen = () => {
    abbruch.current.abort();
    props.onSchliessen();
  };
  const bereit = eintraege.filter((e) => e.status === "fertig" && e.uebernehmen);
  const laeuft = eintraege.some((e) => e.status === "liest");
  const neueTitel = [...new Set(props.vorlagen.map((v) => v.titelVorschlag))];

  return (
    <Modal titel="Datenblätter importieren" onSchliessen={schliessen} breit>
      <p className="hinweis">
        {props.einstellungen.kiVerwenden && props.einstellungen.apiKey
          ? "Die Datenblätter werden mit KI ausgelesen."
          : "Die Datenblätter werden ohne KI aus dem PDF-Text gelesen."}{" "}
        Bitte die Werte prüfen und bei Bedarf korrigieren, bevor du sie übernimmst.
      </p>
      <div className="import-liste">
        {eintraege.map((e) => (
          <div key={e.id} className={`import-karte ${e.status}`}>
            <div className="import-kopf">
              <label className="check">
                <input
                  type="checkbox"
                  disabled={e.status !== "fertig"}
                  checked={e.uebernehmen}
                  onChange={(x) => setE(e.id, (a) => ({ ...a, uebernehmen: x.target.checked }))}
                />
                <b>{e.datei}</b>
              </label>
              {e.status === "liest" && <span className="laedt">wird gelesen …</span>}
              {e.status === "fehler" && <span className="fehler">{e.fehler}</span>}
              {e.ergebnis && <span className="badge">{e.ergebnis.methode === "ki" ? "KI" : "Text"}</span>}
            </div>
            {e.ergebnis && (
              <>
                <div className="raster vier">
                  <label className="feld">
                    <span>Komponente</span>
                    <select
                      value={e.ergebnis.vorlageId}
                      onChange={(x) => {
                        const vorlageId = x.target.value;
                        setE(e.id, (a) => ({ ...a, ziel: zielFuer(vorlageId), ergebnis: { ...a.ergebnis!, vorlageId } }));
                      }}
                    >
                      {props.vorlagen.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="feld">
                    <span>Hersteller</span>
                    <input value={e.ergebnis.hersteller} onChange={(x) => setErg(e.id, (r) => ({ ...r, hersteller: x.target.value }))} />
                  </label>
                  <label className="feld">
                    <span>Typ</span>
                    <input value={e.ergebnis.typ} onChange={(x) => setErg(e.id, (r) => ({ ...r, typ: x.target.value }))} />
                  </label>
                  <label className="feld">
                    <span>Menge</span>
                    <input
                      inputMode="decimal"
                      value={String(e.menge).replace(".", ",")}
                      onChange={(x) => setE(e.id, (a) => ({ ...a, menge: Number(x.target.value.replace(",", ".")) || 0 }))}
                    />
                  </label>
                </div>
                <div className="raster">
                  <label className="feld">
                    <span>Kurztext</span>
                    <input
                      placeholder={findeVorlage(props.vorlagen, e.ergebnis.vorlageId).kurztext}
                      value={e.ergebnis.kurzbeschreibung}
                      onChange={(x) => setErg(e.id, (r) => ({ ...r, kurzbeschreibung: x.target.value }))}
                    />
                  </label>
                  <label className="feld">
                    <span>Einsortieren unter</span>
                    <select value={e.ziel} onChange={(x) => setE(e.id, (a) => ({ ...a, ziel: x.target.value }))}>
                      {props.gruppen.map((g) => (
                        <option key={g.gruppe.id} value={g.gruppe.id}>
                          {g.oz} {g.gruppe.titel}
                        </option>
                      ))}
                      {neueTitel
                        .filter((t) => !props.gruppen.some((g) => g.gruppe.titel.toLowerCase() === t.toLowerCase()))
                        .map((t) => (
                          <option key={t} value={`neu:${t}`}>
                            Neuer Titel: {t}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
                <table className="tech">
                  <thead>
                    <tr>
                      <th>Kennwert</th>
                      <th>Wert</th>
                      <th>Einheit</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {e.ergebnis.werte.map((w, i) => (
                      <tr key={`${w.key}-${i}`}>
                        <td>
                          <input
                            value={w.label}
                            onChange={(x) =>
                              setErg(e.id, (r) => ({ ...r, werte: r.werte.map((v, j) => (j === i ? { ...v, label: x.target.value } : v)) }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            value={w.wert}
                            onChange={(x) =>
                              setErg(e.id, (r) => ({ ...r, werte: r.werte.map((v, j) => (j === i ? { ...v, wert: x.target.value } : v)) }))
                            }
                          />
                        </td>
                        <td className="schmal">
                          <input
                            value={w.einheit}
                            onChange={(x) =>
                              setErg(e.id, (r) => ({ ...r, werte: r.werte.map((v, j) => (j === i ? { ...v, einheit: x.target.value } : v)) }))
                            }
                          />
                        </td>
                        <td className="knoepfe">
                          <button
                            className="klein gefahr"
                            aria-label="Entfernen"
                            onClick={() => setErg(e.id, (r) => ({ ...r, werte: r.werte.filter((_, j) => j !== i) }))}
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                    {e.ergebnis.werte.length === 0 && (
                      <tr>
                        <td colSpan={4} className="leer">
                          Keine Kennwerte gefunden.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {e.ergebnis.hinweise.length > 0 && (
                  <ul className="hinweise">
                    {e.ergebnis.hinweise.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        ))}
      </div>
      <div className="modal-fuss">
        <label className="check">
          <input type="checkbox" checked={leitfabrikat} onChange={(x) => setLeitfabrikat(x.target.checked)} />
          Fabrikat als Leitfabrikat „o. glw.“ ausschreiben
        </label>
        <span className="platz" />
        <button onClick={schliessen}>Abbrechen</button>
        <button
          className="primaer"
          disabled={bereit.length === 0}
          onClick={() => {
            props.onUebernehmen(bereit.map((e) => ({ ergebnis: e.ergebnis!, menge: e.menge, ziel: e.ziel, leitfabrikat })));
            props.onSchliessen();
          }}
        >
          {laeuft ? "Fertige übernehmen" : "Übernehmen"} ({bereit.length})
        </button>
      </div>
    </Modal>
  );
}
