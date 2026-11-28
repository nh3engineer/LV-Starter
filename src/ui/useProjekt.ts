// Projektzustand mit Rückgängig/Wiederholen und automatischem Speichern im Browser.
import { produce, type Draft } from "immer";
import { useCallback, useEffect, useReducer } from "react";
import { leeresProjekt, type LVProjekt } from "../core/model";
import { ladeProjekt, speichereProjekt } from "./speicher";

interface Zustand {
  aktuell: LVProjekt;
  zurueck: LVProjekt[];
  vor: LVProjekt[];
  /** Letzte Eingabe (Feld + Zeit), um Tastenanschläge zu einem Schritt zusammenzufassen. */
  letzte?: { feld: string; zeit: number };
}

type Aktion =
  | { typ: "aendern"; fn: (d: Draft<LVProjekt>) => void; feld?: string }
  | { typ: "ersetzen"; projekt: LVProjekt }
  | { typ: "rueckgaengig" }
  | { typ: "wiederholen" };

const MAX = 200;

function reducer(z: Zustand, a: Aktion): Zustand {
  switch (a.typ) {
    case "aendern": {
      const neu = produce(z.aktuell, a.fn);
      if (neu === z.aktuell) return z;
      const jetzt = Date.now();
      if (a.feld && z.letzte?.feld === a.feld && jetzt - z.letzte.zeit < 1500) {
        return { ...z, aktuell: neu, vor: [], letzte: { feld: a.feld, zeit: jetzt } };
      }
      return {
        aktuell: neu,
        zurueck: [...z.zurueck, z.aktuell].slice(-MAX),
        vor: [],
        letzte: a.feld ? { feld: a.feld, zeit: jetzt } : undefined,
      };
    }
    case "ersetzen":
      return { aktuell: a.projekt, zurueck: [...z.zurueck, z.aktuell].slice(-MAX), vor: [] };
    case "rueckgaengig": {
      if (!z.zurueck.length) return z;
      const vorher = z.zurueck[z.zurueck.length - 1];
      return { aktuell: vorher, zurueck: z.zurueck.slice(0, -1), vor: [z.aktuell, ...z.vor] };
    }
    case "wiederholen": {
      if (!z.vor.length) return z;
      return { aktuell: z.vor[0], zurueck: [...z.zurueck, z.aktuell], vor: z.vor.slice(1) };
    }
  }
}

export function useProjekt() {
  const [z, dispatch] = useReducer(reducer, undefined, () => ({
    aktuell: ladeProjekt() ?? leeresProjekt(),
    zurueck: [],
    vor: [],
  }));

  useEffect(() => {
    const t = setTimeout(() => speichereProjekt(z.aktuell), 300);
    return () => clearTimeout(t);
  }, [z.aktuell]);

  /** feld: Kennung des Eingabefelds; aufeinanderfolgende Eingaben ins selbe Feld ergeben einen Rückgängig-Schritt. */
  const aendern = useCallback(
    (fn: (d: Draft<LVProjekt>) => void, feld?: string) => dispatch({ typ: "aendern", fn, feld }),
    [],
  );
  const ersetzen = useCallback((projekt: LVProjekt) => dispatch({ typ: "ersetzen", projekt }), []);
  const rueckgaengig = useCallback(() => dispatch({ typ: "rueckgaengig" }), []);
  const wiederholen = useCallback(() => dispatch({ typ: "wiederholen" }), []);

  return {
    projekt: z.aktuell,
    aendern,
    ersetzen,
    rueckgaengig,
    wiederholen,
    kannZurueck: z.zurueck.length > 0,
    kannVor: z.vor.length > 0,
  };
}
