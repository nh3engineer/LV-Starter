// LV-Baum mit Ordnungszahlen, Auswahl und Drag & Drop.
import { useState } from "react";
import type { LVKnoten, LVProjekt } from "../core/model";
import { formatEuro, formatMenge, nummeriere, positionsBetrag, summe } from "../core/tree";

export type Ablage = "vor" | "nach" | "innen";

interface Props {
  projekt: LVProjekt;
  auswahl: string | null;
  onAuswahl: (id: string | null) => void;
  onVerschieben: (id: string, zielId: string, lage: Ablage) => void;
  zugeklappt: Set<string>;
  onKlappen: (id: string) => void;
  mitPreisen: boolean;
}

export function Baum({ projekt, auswahl, onAuswahl, onVerschieben, zugeklappt, onKlappen, mitPreisen }: Props) {
  const zeilen = nummeriere(projekt.wurzel, projekt.nummerierung);
  const [ziehe, setZiehe] = useState<string | null>(null);
  const [ueber, setUeber] = useState<{ id: string; lage: Ablage } | null>(null);

  // Ausgeblendete Knoten (in zugeklappten Gruppen) überspringen.
  const versteckt = new Set<string>();
  const markiere = (k: LVKnoten, verbergen: boolean) => {
    if (verbergen) versteckt.add(k.id);
    if (k.kind === "gruppe") k.kinder.forEach((c) => markiere(c, verbergen || zugeklappt.has(k.id)));
  };
  projekt.wurzel.forEach((k) => markiere(k, false));

  const lageAus = (e: React.DragEvent, k: LVKnoten): Ablage => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    if (k.kind === "gruppe" && y > 0.3 && y < 0.7) return "innen";
    return y < 0.5 ? "vor" : "nach";
  };

  return (
    <div className="baum" role="tree">
      <div
        className={`baum-zeile projekt ${auswahl === null ? "aktiv" : ""}`}
        onClick={() => onAuswahl(null)}
        role="treeitem"
        aria-selected={auswahl === null}
      >
        <span className="oz">●</span>
        <span className="text">Projektdaten &amp; Vorbemerkungen</span>
      </div>
      {zeilen
        .filter((z) => !versteckt.has(z.knoten.id))
        .map(({ knoten: k, oz, ebene }) => {
          const istGruppe = k.kind === "gruppe";
          const markierung = ueber?.id === k.id ? `drop-${ueber.lage}` : "";
          return (
            <div
              key={k.id}
              role="treeitem"
              aria-selected={auswahl === k.id}
              className={`baum-zeile ${istGruppe ? "gruppe" : "position"} ${auswahl === k.id ? "aktiv" : ""} ${markierung} ${ziehe === k.id ? "zieht" : ""}`}
              style={{ paddingLeft: 8 + (ebene - 1) * 16 }}
              draggable
              onDragStart={(e) => {
                setZiehe(k.id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", k.id);
              }}
              onDragEnd={() => {
                setZiehe(null);
                setUeber(null);
              }}
              onDragOver={(e) => {
                if (!ziehe || ziehe === k.id) return;
                e.preventDefault();
                const lage = lageAus(e, k);
                if (ueber?.id !== k.id || ueber.lage !== lage) setUeber({ id: k.id, lage });
              }}
              onDragLeave={() => setUeber((u) => (u?.id === k.id ? null : u))}
              onDrop={(e) => {
                e.preventDefault();
                if (ziehe) onVerschieben(ziehe, k.id, lageAus(e, k));
                setZiehe(null);
                setUeber(null);
              }}
              onClick={() => onAuswahl(k.id)}
            >
              {istGruppe ? (
                <button
                  className="klapp"
                  aria-label={zugeklappt.has(k.id) ? "Aufklappen" : "Zuklappen"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onKlappen(k.id);
                  }}
                >
                  {zugeklappt.has(k.id) ? "▸" : "▾"}
                </button>
              ) : (
                <span className="klapp" />
              )}
              <span className="oz">{oz}</span>
              <span className="text">{istGruppe ? k.titel : k.kurztext || "(ohne Kurztext)"}</span>
              <span className="info">
                {istGruppe
                  ? mitPreisen
                    ? formatEuro(summe(k.kinder))
                    : ""
                  : `${formatMenge(k.menge)} ${k.einheit}${mitPreisen && k.ep !== undefined ? ` · ${formatEuro(positionsBetrag(k))}` : ""}`}
                {!istGruppe && k.art !== "normal" ? <em className="art"> {k.art}</em> : null}
              </span>
            </div>
          );
        })}
      {zeilen.length === 0 && (
        <p className="leer">
          Noch keine Positionen. Lege einen Titel an oder importiere Datenblätter.
        </p>
      )}
    </div>
  );
}
