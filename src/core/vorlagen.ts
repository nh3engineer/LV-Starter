// Positionsvorlagen je Komponententyp (Kältetechnik).
// Eine Vorlage liefert Kurztext, Langtext, Einheit und die Liste der
// technischen Kennwerte, die aus einem Datenblatt befüllt werden.

export interface VorlagenParam {
  key: string;
  label: string;
  einheit: string;
  /** Begriffe, unter denen der Wert in Datenblättern auftaucht (DE/EN). */
  synonyme: string[];
}

export interface Vorlage {
  id: string;
  name: string;
  /** Vorgeschlagener Titel, unter dem die Position einsortiert wird. */
  titelVorschlag: string;
  /** Schlüsselwörter zur Erkennung des Komponententyps im Datenblatt. */
  erkennung: string[];
  kurztext: string;
  langtext: string;
  einheit: string;
  parameter: VorlagenParam[];
  /** Vom Anwender angelegt (statt eingebaut). */
  eigene?: boolean;
}

const KM: VorlagenParam = {
  key: "kaeltemittel",
  label: "Kältemittel",
  einheit: "",
  synonyme: ["Kältemittel", "Refrigerant", "Medium"],
};
const MASSE: VorlagenParam[] = [
  { key: "abmessungen", label: "Abmessungen (L x B x H)", einheit: "mm", synonyme: ["Abmessungen", "Dimensions", "L x B x H", "LxBxH"] },
  { key: "gewicht", label: "Gewicht (leer)", einheit: "kg", synonyme: ["Gewicht", "Leergewicht", "Weight", "Net weight"] },
];
const SCHALL: VorlagenParam = {
  key: "schallleistung",
  label: "Schallleistungspegel LwA",
  einheit: "dB(A)",
  synonyme: ["Schallleistungspegel", "Schallleistung", "LwA", "Sound power level", "Sound power"],
};
const SCHALLDRUCK: VorlagenParam = {
  key: "schalldruck",
  label: "Schalldruckpegel LpA (10 m)",
  einheit: "dB(A)",
  synonyme: ["Schalldruckpegel", "LpA", "Sound pressure level", "Sound pressure"],
};

export const STANDARD_VORLAGEN: Vorlage[] = [
  {
    id: "verfluessiger",
    name: "Luftgekühlter Verflüssiger",
    titelVorschlag: "Verflüssiger und Rückkühler",
    erkennung: ["Verflüssiger", "Condenser", "Kondensator", "condensing"],
    kurztext: "Luftgekühlter Verflüssiger",
    langtext:
      "Luftgekühlter Verflüssiger zur Aufstellung im Freien, mit geräusch- und schwingungsdämpfender " +
      "Zwischenlage zur Aufstellung auf bauseitiger Stahlkonstruktion.\n" +
      "Ventilatoren mit EC-Motoren, Reparaturschalter je Ventilator, Verkabelung auf Klemmenkasten.\n" +
      "Wärmetauscherrohre und Lamellen gemäß technischen Daten, Gehäuse korrosionsgeschützt.\n" +
      "Komplett liefern, einbringen und betriebsfertig montieren. Der angegebene Schallleistungspegel " +
      "darf nicht überschritten werden.",
    einheit: "Stk",
    parameter: [
      { key: "qc", label: "Verflüssigerleistung Qc", einheit: "kW", synonyme: ["Verflüssigerleistung", "Verflüssigungsleistung", "Leistung", "Qc", "Heat rejection", "Capacity", "Condenser capacity"] },
      { key: "tc", label: "Verflüssigungstemperatur tc", einheit: "°C", synonyme: ["Verflüssigungstemperatur", "Kondensationstemperatur", "tc", "Condensing temperature", "Condensing temp"] },
      { key: "tl", label: "Lufteintrittstemperatur tL", einheit: "°C", synonyme: ["Lufteintrittstemperatur", "Lufteintritt", "Air inlet temperature", "Air inlet", "Ambient"] },
      KM,
      { key: "flaeche", label: "Übertragungsfläche", einheit: "m²", synonyme: ["Übertragungsfläche", "Austauschfläche", "Fläche", "Surface", "Heat exchange surface"] },
      { key: "rohrvolumen", label: "Rohrvolumen", einheit: "dm³", synonyme: ["Rohrvolumen", "Rohrinhalt", "Inhalt", "Tube volume", "Internal volume"] },
      { key: "luftvolumenstrom", label: "Luftvolumenstrom", einheit: "m³/h", synonyme: ["Luftvolumenstrom", "Luftmenge", "Air flow", "Air volume"] },
      { key: "ventilatoren", label: "Anzahl Ventilatoren", einheit: "Stk", synonyme: ["Anzahl Ventilatoren", "Ventilatoren", "Fans", "No. of fans"] },
      { key: "leistungsaufnahme", label: "Leistungsaufnahme Ventilatoren", einheit: "kW", synonyme: ["Leistungsaufnahme", "Elektrische Leistung", "Power consumption", "Power input"] },
      SCHALL,
      SCHALLDRUCK,
      ...MASSE,
    ],
  },
  {
    id: "luftkuehler",
    name: "Luftkühler (Verdampfer)",
    titelVorschlag: "Kälteverteilung",
    erkennung: ["Luftkühler", "Verdampfer", "Air cooler", "Unit cooler", "Evaporator"],
    kurztext: "Luftkühler",
    langtext:
      "Luftkühler für Deckenmontage im Kühlraum, Gehäuse aus beschichtetem Aluminium bzw. Edelstahl, " +
      "Ventilatoren mit EC-Motoren, Abtauung gemäß technischen Daten.\n" +
      "Inklusive Befestigungsmaterial, Tropfwanne und Anschlussstutzen. Komplett liefern und betriebsfertig montieren.",
    einheit: "Stk",
    parameter: [
      { key: "q0", label: "Kälteleistung Q0", einheit: "kW", synonyme: ["Kälteleistung", "Kühlleistung", "Q0", "Qo", "Cooling capacity", "Capacity"] },
      { key: "t0", label: "Verdampfungstemperatur t0", einheit: "°C", synonyme: ["Verdampfungstemperatur", "t0", "to", "Evaporating temperature", "Evaporation temperature"] },
      { key: "tl", label: "Lufteintrittstemperatur tL1", einheit: "°C", synonyme: ["Lufteintrittstemperatur", "Lufteintritt", "Raumtemperatur", "Air inlet temperature", "Air inlet"] },
      KM,
      { key: "luftvolumenstrom", label: "Luftvolumenstrom", einheit: "m³/h", synonyme: ["Luftvolumenstrom", "Luftmenge", "Air flow", "Air volume"] },
      { key: "wurfweite", label: "Wurfweite", einheit: "m", synonyme: ["Wurfweite", "Air throw", "Throw"] },
      { key: "lamellenabstand", label: "Lamellenabstand", einheit: "mm", synonyme: ["Lamellenabstand", "Lamellenteilung", "Fin spacing", "Fin pitch"] },
      { key: "flaeche", label: "Übertragungsfläche", einheit: "m²", synonyme: ["Übertragungsfläche", "Fläche", "Surface"] },
      { key: "abtauung", label: "Abtauart / Abtauleistung", einheit: "", synonyme: ["Abtauung", "Abtauleistung", "Defrost"] },
      { key: "ventilatoren", label: "Anzahl Ventilatoren", einheit: "Stk", synonyme: ["Anzahl Ventilatoren", "Ventilatoren", "Fans"] },
      { key: "leistungsaufnahme", label: "Leistungsaufnahme Ventilatoren", einheit: "kW", synonyme: ["Leistungsaufnahme", "Power consumption", "Power input"] },
      SCHALLDRUCK,
      ...MASSE,
    ],
  },
  {
    id: "verdichter",
    name: "Verdichter / Verdichtersatz",
    titelVorschlag: "Verdichter",
    erkennung: ["Verdichter", "Kompressor", "Compressor", "Schraubenverdichter", "Hubkolben", "Screw"],
    kurztext: "Verdichtersatz",
    langtext:
      "Verdichtersatz, bestehend aus Verdichter, Antriebsmotor, Kupplung, Ölabscheider, Ölkühler und " +
      "Grundrahmen, werkseitig verrohrt und verkabelt, inklusive Sicherheitseinrichtungen nach EN 378.\n" +
      "Komplett liefern, einbringen, aufstellen und betriebsfertig montieren.",
    einheit: "Stk",
    parameter: [
      { key: "q0", label: "Kälteleistung Q0", einheit: "kW", synonyme: ["Kälteleistung", "Q0", "Qo", "Cooling capacity", "Refrigeration capacity", "Capacity"] },
      { key: "pe", label: "Leistungsaufnahme Pe", einheit: "kW", synonyme: ["Leistungsaufnahme", "Wellenleistung", "Pe", "Power input", "Shaft power", "Absorbed power"] },
      { key: "cop", label: "Leistungszahl COP", einheit: "", synonyme: ["COP", "Leistungszahl", "EER"] },
      { key: "t0", label: "Verdampfungstemperatur t0", einheit: "°C", synonyme: ["Verdampfungstemperatur", "t0", "Evaporating temperature", "Suction temperature"] },
      { key: "tc", label: "Verflüssigungstemperatur tc", einheit: "°C", synonyme: ["Verflüssigungstemperatur", "tc", "Condensing temperature"] },
      KM,
      { key: "foerdervolumen", label: "Fördervolumen", einheit: "m³/h", synonyme: ["Fördervolumen", "Hubvolumen", "Swept volume", "Displacement"] },
      { key: "drehzahl", label: "Drehzahl", einheit: "1/min", synonyme: ["Drehzahl", "Speed", "rpm"] },
      { key: "motorleistung", label: "Motornennleistung", einheit: "kW", synonyme: ["Motornennleistung", "Motorleistung", "Motor power", "Rated power"] },
      { key: "regelung", label: "Leistungsregelung", einheit: "", synonyme: ["Leistungsregelung", "Regelbereich", "Capacity control"] },
      SCHALL,
      ...MASSE,
    ],
  },
  {
    id: "pumpe",
    name: "Pumpe",
    titelVorschlag: "Pumpen",
    erkennung: ["Pumpe", "Pump", "Kreiselpumpe", "Spaltrohr"],
    kurztext: "Pumpe",
    langtext:
      "Pumpe komplett mit Motor, Grundplatte bzw. Konsole und Anschlussflanschen, für das angegebene Fördermedium " +
      "geeignet. Inklusive Gegenflansche, Dichtungen und Befestigungsmaterial. Liefern und betriebsfertig montieren.",
    einheit: "Stk",
    parameter: [
      { key: "medium", label: "Fördermedium", einheit: "", synonyme: ["Fördermedium", "Medium", "Fluid", "Liquid"] },
      { key: "volumenstrom", label: "Volumenstrom", einheit: "m³/h", synonyme: ["Volumenstrom", "Fördermenge", "Förderstrom", "Flow rate", "Flow"] },
      { key: "foerderhoehe", label: "Förderhöhe", einheit: "m", synonyme: ["Förderhöhe", "Head", "Delivery head"] },
      { key: "motorleistung", label: "Motornennleistung P2", einheit: "kW", synonyme: ["Motornennleistung", "Motorleistung", "P2", "Rated power", "Motor power"] },
      { key: "drehzahl", label: "Drehzahl", einheit: "1/min", synonyme: ["Drehzahl", "Speed", "rpm"] },
      { key: "dn", label: "Anschlussnennweite", einheit: "DN", synonyme: ["Nennweite", "Anschluss", "DN", "Connection"] },
      { key: "temperatur", label: "Medientemperatur", einheit: "°C", synonyme: ["Medientemperatur", "Temperatur", "Temperature"] },
      ...MASSE,
    ],
  },
  {
    id: "waermetauscher",
    name: "Plattenwärmetauscher",
    titelVorschlag: "Wärmerückgewinnung",
    erkennung: ["Wärmetauscher", "Wärmeübertrager", "Plattenwärmetauscher", "Heat exchanger", "Plate"],
    kurztext: "Plattenwärmetauscher",
    langtext:
      "Plattenwärmetauscher gemäß technischen Daten, inklusive Isolierung, Konsole und Anschlüssen. " +
      "Druckgeräte gemäß Druckgeräterichtlinie 2014/68/EU mit Konformitätserklärung. Liefern und betriebsfertig montieren.",
    einheit: "Stk",
    parameter: [
      { key: "leistung", label: "Übertragungsleistung", einheit: "kW", synonyme: ["Übertragungsleistung", "Leistung", "Heat load", "Capacity", "Duty"] },
      { key: "medium1", label: "Medium primär", einheit: "", synonyme: ["Medium primär", "Primärmedium", "Primary fluid", "Hot side"] },
      { key: "temp1", label: "Temperaturen primär (ein/aus)", einheit: "°C", synonyme: ["Temperatur primär", "Primär ein/aus", "Primary inlet/outlet"] },
      { key: "medium2", label: "Medium sekundär", einheit: "", synonyme: ["Medium sekundär", "Sekundärmedium", "Secondary fluid", "Cold side"] },
      { key: "temp2", label: "Temperaturen sekundär (ein/aus)", einheit: "°C", synonyme: ["Temperatur sekundär", "Sekundär ein/aus", "Secondary inlet/outlet"] },
      { key: "druckverlust", label: "Druckverlust", einheit: "kPa", synonyme: ["Druckverlust", "Pressure drop"] },
      { key: "flaeche", label: "Übertragungsfläche", einheit: "m²", synonyme: ["Übertragungsfläche", "Fläche", "Heat transfer area", "Area"] },
      { key: "ps", label: "Max. zulässiger Druck PS", einheit: "bar", synonyme: ["zulässiger Druck", "PS", "Design pressure", "Max. pressure"] },
      ...MASSE,
    ],
  },
  {
    id: "rueckkuehler",
    name: "Rückkühler",
    titelVorschlag: "Verflüssiger und Rückkühler",
    erkennung: ["Rückkühler", "Trockenkühler", "Hybridkühler", "Dry cooler", "Drycooler", "Fluid cooler"],
    kurztext: "Rückkühler",
    langtext:
      "Rückkühler zur Aufstellung im Freien, mit EC-Ventilatoren, Reparaturschaltern und Verkabelung auf Klemmenkasten. " +
      "Inklusive Füße bzw. Konsolen und Entlüftung/Entleerung. Liefern, einbringen und betriebsfertig montieren.",
    einheit: "Stk",
    parameter: [
      { key: "leistung", label: "Leistung", einheit: "kW", synonyme: ["Leistung", "Capacity", "Heat rejection"] },
      { key: "medium", label: "Medium", einheit: "", synonyme: ["Medium", "Fluid", "Glykol", "Glycol"] },
      { key: "temp", label: "Medientemperatur ein/aus", einheit: "°C", synonyme: ["Eintritt/Austritt", "Fluid inlet/outlet", "Medientemperatur"] },
      { key: "tl", label: "Lufteintrittstemperatur", einheit: "°C", synonyme: ["Lufteintrittstemperatur", "Air inlet temperature", "Air inlet"] },
      { key: "volumenstrom", label: "Volumenstrom Medium", einheit: "m³/h", synonyme: ["Volumenstrom", "Flow rate"] },
      { key: "ventilatoren", label: "Anzahl Ventilatoren", einheit: "Stk", synonyme: ["Anzahl Ventilatoren", "Ventilatoren", "Fans"] },
      { key: "leistungsaufnahme", label: "Leistungsaufnahme", einheit: "kW", synonyme: ["Leistungsaufnahme", "Power consumption"] },
      SCHALL,
      ...MASSE,
    ],
  },
  {
    id: "behaelter",
    name: "Behälter / Abscheider",
    titelVorschlag: "Nebenaggregate",
    erkennung: ["Abscheider", "Sammler", "Behälter", "Receiver", "Separator", "Vessel"],
    kurztext: "Kältemittelbehälter",
    langtext:
      "Druckbehälter gemäß Druckgeräterichtlinie 2014/68/EU, mit Anschlussstutzen, Füßen bzw. Sattel, " +
      "Schauglas/Füllstandsanzeige nach Erfordernis, inklusive Sicherheitsventilen und Dokumentation. " +
      "Liefern, einbringen und betriebsfertig montieren.",
    einheit: "Stk",
    parameter: [
      { key: "volumen", label: "Volumen", einheit: "l", synonyme: ["Volumen", "Inhalt", "Volume", "Capacity"] },
      KM,
      { key: "ps", label: "Max. zulässiger Druck PS", einheit: "bar", synonyme: ["zulässiger Druck", "PS", "Design pressure", "Max. allowable pressure"] },
      { key: "ts", label: "Zulässige Temperatur TS", einheit: "°C", synonyme: ["zulässige Temperatur", "TS", "Design temperature"] },
      { key: "kategorie", label: "Kategorie nach DGRL", einheit: "", synonyme: ["Kategorie", "Category", "PED"] },
      ...MASSE,
    ],
  },
  {
    id: "ventil",
    name: "Armatur / Ventil",
    titelVorschlag: "Armaturen & Automatik",
    erkennung: ["Ventil", "Valve", "Absperrventil", "Magnetventil", "Motorventil", "Rückschlagventil", "Filter"],
    kurztext: "Absperrventil",
    langtext:
      "Armatur für das angegebene Kältemittel, mit Anschweißenden bzw. Flanschen, inklusive Dichtungen. " +
      "Liefern und in die Rohrleitung einbauen.",
    einheit: "Stk",
    parameter: [
      { key: "dn", label: "Nennweite", einheit: "DN", synonyme: ["Nennweite", "DN", "Size"] },
      KM,
      { key: "ps", label: "Max. Betriebsdruck PS", einheit: "bar", synonyme: ["Betriebsdruck", "PS", "MOPD", "Max. working pressure"] },
      { key: "kv", label: "Kv-Wert", einheit: "m³/h", synonyme: ["Kv-Wert", "Kv", "Kvs"] },
      { key: "anschluss", label: "Anschlussart", einheit: "", synonyme: ["Anschlussart", "Anschluss", "Connection"] },
      { key: "betaetigung", label: "Betätigung / Spannung", einheit: "", synonyme: ["Betätigung", "Spannung", "Coil", "Voltage", "Actuator"] },
    ],
  },
  {
    id: "allgemein",
    name: "Allgemeine Position",
    titelVorschlag: "Sonstiges",
    erkennung: [],
    kurztext: "Position",
    langtext: "",
    einheit: "Stk",
    parameter: [],
  },
];

export function findeVorlage(vorlagen: Vorlage[], id: string | undefined): Vorlage {
  return vorlagen.find((v) => v.id === id) ?? vorlagen.find((v) => v.id === "allgemein") ?? STANDARD_VORLAGEN[STANDARD_VORLAGEN.length - 1];
}
