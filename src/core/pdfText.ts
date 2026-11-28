// Reinen Text aus einem PDF lesen (für das Auslesen ohne KI).
import { extractText, getDocumentProxy } from "unpdf";

export async function pdfText(daten: ArrayBuffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(daten.slice(0)));
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}

export function zuBase64(daten: ArrayBuffer): string {
  const bytes = new Uint8Array(daten);
  let binaer = "";
  const block = 0x8000;
  for (let i = 0; i < bytes.length; i += block) {
    binaer += String.fromCharCode(...bytes.subarray(i, i + block));
  }
  return btoa(binaer);
}
