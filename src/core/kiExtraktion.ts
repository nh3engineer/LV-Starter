// Datenblatt mit Claude auslesen: das PDF geht direkt als Dokument an die API,
// die Antwort kommt als geprüftes JSON (Structured Outputs) zurück.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { ExtraktionsErgebnis } from "./extraktion";
import type { Vorlage } from "./vorlagen";

export const KI_MODELL = "claude-opus-5-5";

function schemaFuer(vorlagen: Vorlage[]) {
  const ids = vorlagen.map((v) => v.id) as [string, ...string[]];
  return z.object({
    vorlage_id: z.enum(ids),
    hersteller: z.string(),
    typ: z.string(),
    kurzbeschreibung: z.string(),
    werte: z.array(
      z.object({
        key: z.string(),
        label: z.string(),
        wert: z.string(),
        einheit: z.string(),
      }),
    ),
    hinweise: z.array(z.string()),
  });
}

function anweisung(vorlagen: Vorlage[]): string {
  const katalog = vorlagen
    .map(
      (v) =>
        `- ${v.id} (${v.name}): ` +
        (v.parameter.length ? v.parameter.map((p) => `${p.key} = ${p.label}${p.einheit ? ` [${p.einheit}]` : ""}`).join("; ") : "keine festen Kennwerte"),
    )
    .join("\n");
  return `Du liest ein Herstellerdatenblatt einer Komponente der Kältetechnik aus, damit ein Planer daraus eine Position für ein Leistungsverzeichnis (Ausschreibung) erstellen kann.

Ordne die Komponente genau einer dieser Vorlagen zu und übernimm die Kennwerte mit dem passenden key:
${katalog}

Regeln:
- Übernimm nur Werte, die im Datenblatt stehen. Erfinde nichts und rechne nichts um, außer in die angegebene Einheit.
- wert: nur die Zahl bzw. der Text, deutsche Schreibweise mit Dezimalkomma. Bei Bereichen "a / b".
- einheit: die Einheit aus der Vorlage, sonst die des Datenblatts.
- Wichtige Kennwerte, die keine Vorlage abdeckt, als zusätzliche Einträge mit eigenem key in snake_case aufnehmen (höchstens 8).
- Gibt es mehrere Auslegungspunkte oder Varianten, nimm den als Auslegung markierten bzw. den ersten und nenne die anderen in hinweise.
- kurzbeschreibung: ein Kurztext für das LV, höchstens 70 Zeichen, ohne Herstellername, z. B. "Luftgekühlter NH3-Verflüssiger, V-Form".
- hinweise: Unklarheiten, fehlende Angaben oder Auffälligkeiten, auf Deutsch, knapp.`;
}

export interface KiOptionen {
  apiKey: string;
  datei: string;
  pdfBase64: string;
  vorlagen: Vorlage[];
  signal?: AbortSignal;
}

export class KiFehler extends Error {}

export async function extrahiereMitKi(o: KiOptionen): Promise<ExtraktionsErgebnis> {
  // Die App läuft nur im Browser des Anwenders; der API-Schlüssel ist sein eigener
  // und wird lokal gespeichert. Deshalb ist der Browserzugriff hier gewollt.
  const client = new Anthropic({ apiKey: o.apiKey, dangerouslyAllowBrowser: true });
  let response;
  try {
    response = await client.messages.parse(
      {
        model: KI_MODELL,
        max_tokens: 16000,
        output_config: { effort: "medium", format: zodOutputFormat(schemaFuer(o.vorlagen)) },
        messages: [
          {
            role: "user",
            content: [
              { type: "document", source: { type: "base64", media_type: "application/pdf", data: o.pdfBase64 }, title: o.datei },
              { type: "text", text: anweisung(o.vorlagen) },
            ],
          },
        ],
      },
      { signal: o.signal },
    );
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new KiFehler("Der API-Schlüssel wurde abgelehnt. Bitte in den Einstellungen prüfen.");
    if (err instanceof Anthropic.RateLimitError) throw new KiFehler("Zu viele Anfragen in kurzer Zeit. Bitte gleich noch einmal versuchen.");
    if (err instanceof Anthropic.BadRequestError) throw new KiFehler(`Die Anfrage wurde abgelehnt: ${err.message}`);
    if (err instanceof Anthropic.APIConnectionError) throw new KiFehler("Keine Verbindung zur KI. Internetverbindung prüfen.");
    if (err instanceof Anthropic.APIError) throw new KiFehler(`KI-Fehler ${err.status ?? ""}: ${err.message}`);
    throw err;
  }
  if (response.stop_reason === "refusal") throw new KiFehler("Die KI hat dieses Dokument nicht verarbeitet.");
  if (response.stop_reason === "max_tokens") throw new KiFehler("Die Antwort der KI war zu lang und wurde abgeschnitten.");
  const r = response.parsed_output;
  if (!r) throw new KiFehler("Die Antwort der KI konnte nicht gelesen werden.");
  return {
    datei: o.datei,
    methode: "ki",
    vorlageId: r.vorlage_id,
    hersteller: r.hersteller,
    typ: r.typ,
    kurzbeschreibung: r.kurzbeschreibung,
    werte: r.werte,
    hinweise: r.hinweise,
  };
}
