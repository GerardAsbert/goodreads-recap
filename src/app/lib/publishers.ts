// Publishing houses from the export's "Publisher" column (the publisher of the edition on the
// shelf). Goodreads writes the same house many ways ("Plaza & Janés", "Plaza y Janes S.A."), so
// names are reduced to a key for matching; the key also finds the big group an imprint belongs to.

/** Groups by their current owner (checked December 2026). Anything not listed counts as independent. */
const GROUPS: Record<string, string[]> = {
  "Penguin Random House": [
    // English
    "Penguin", "Penguin Classics", "Penguin Modern Classics", "Penguin Press", "Puffin", "Viking", "Riverhead", "Berkley", "Ace", "Roc",
    "Dutton", "Putnam", "G.P. Putnam's Sons", "Plume", "Avery", "Signet", "Signet Classics", "New American Library", "NAL", "Dial",
    "Dial Press", "Razorbill", "Philomel", "Kokila", "Portfolio", "Sentinel", "Tarcher", "Pamela Dorman", "Random House", "Knopf",
    "Alfred A. Knopf", "Vintage", "Vintage Classics", "Anchor", "Doubleday", "Crown", "Broadway", "Ballantine", "Del Rey", "Bantam",
    "Bantam Classics", "Dell", "Delacorte", "Spectra", "Modern Library", "Pantheon", "Schocken", "Everyman's Library", "Clarkson Potter",
    "Ten Speed Press", "Harmony", "Hogarth", "One World", "Yearling", "Laurel-Leaf", "Golden Books", "Ladybird", "Corgi", "Transworld",
    "Black Swan", "Jonathan Cape", "Chatto & Windus", "Harvill Secker", "Hamish Hamilton", "Fig Tree", "Allen Lane", "Michael Joseph",
    "Ebury", "Century", "Arrow", "Cornerstone", "Hutchinson", "William Heinemann", "Windmill", "Bodley Head", "Dorling Kindersley", "DK",
    "McClelland & Stewart", "Tundra", "Bantam Doubleday Dell",
    // Spanish and Catalan (Santillana imprints 2014, Ediciones B 2017, Salamandra 2019, Roca 2023)
    "Alfaguara", "Lumen", "Debolsillo", "Plaza & Janés", "Grijalbo", "Literatura Random House", "Taurus", "Debate", "Aguilar",
    "Suma de Letras", "Punto de Lectura", "Ediciones B", "B de Bolsillo", "Nova", "Vergara", "Bruguera", "B de Blok", "Salamandra",
    "Fantascy", "Roca", "Roca Bolsillo", "Montena", "Beascoa", "Nube de Tinta", "Rosa dels Vents", "Penguin Clásicos", "Reservoir Books",
    "Caballo de Troya", "Cisne", "Conecta", "Sudamericana", "Altea", "Random House Mondadori", "Grijalbo Mondadori", "Objetiva",
    // Portuguese and German
    "Companhia das Letras", "Seguinte", "Paralela", "Zahar", "Suma", "Heyne", "Goldmann", "Blanvalet", "btb", "Luchterhand",
    "Penhaligon", "cbj", "cbt", "DVA", "Siedler", "Knaus", "Manesse", "Limes", "C. Bertelsmann", "Kösel",
  ],
  HarperCollins: [
    "Harper", "Harper Perennial", "HarperOne", "Harper Voyager", "Voyager", "William Morrow", "Morrow", "Avon", "Eos", "Ecco",
    "HarperTeen", "Katherine Tegen", "Greenwillow", "Balzer + Bray", "HarperVia", "Mariner", "Houghton Mifflin Harcourt",
    "Houghton Mifflin", "Harcourt", "Clarion", "Amistad", "Dey Street", "Custom House", "Harlequin", "HQ", "Mills & Boon", "Mira",
    "Grafton", "Fontana", "Collins", "Thomas Nelson", "Zondervan", "4th Estate", "Fourth Estate", "The Borough Press", "One More Chapter",
  ],
  Hachette: [
    // English
    "Hachette", "Hachette Book Group", "Little, Brown", "Little, Brown and Company", "Orbit", "Redhook", "Grand Central",
    "Grand Central Publishing", "Forever", "Mulholland", "Twelve", "Back Bay", "Basic Books", "PublicAffairs", "Running Press",
    "Hodder & Stoughton", "Hodder", "Headline", "Quercus", "John Murray", "Sceptre", "Orion", "Gollancz", "Weidenfeld & Nicolson",
    "Phoenix", "Sphere", "Abacus", "Virago", "Piatkus", "Constable", "Corsair", "Robinson", "Octopus", "Orchard",
    // French
    "Grasset", "Fayard", "Stock", "Calmann-Lévy", "JC Lattès", "Lattès", "Le Livre de Poche", "Livre de Poche", "Hachette Romans",
    "Larousse", "Armand Colin", "Dunod", "Marabout", "Hatier", "Le Masque",
    // Spanish and Catalan (Grupo Anaya)
    "Anaya", "Grupo Anaya", "Anaya Multimedia", "Alianza", "Barcanova", "Bruño", "Algar", "Salvat", "Cátedra", "Tecnos", "Pirámide",
  ],
  Macmillan: [
    "Macmillan", "Tor", "Tor Teen", "Tordotcom", "Tor.com", "Forge", "St. Martin's", "St. Martin's Press", "St. Martin's Griffin",
    "Minotaur", "Wednesday Books", "Picador", "Farrar, Straus and Giroux", "FSG", "MCD", "Henry Holt", "Holt", "Metropolitan",
    "Flatiron", "Celadon", "Feiwel & Friends", "Square Fish", "Roaring Brook", "First Second", "Pan", "Pan Macmillan", "Mantle",
    "Bluebird",
  ],
  "Simon & Schuster": [
    "Simon & Schuster", "S&S", "Scribner", "Atria", "Gallery", "Pocket", "Pocket Books", "Touchstone", "Free Press", "Saga Press",
    "Simon Element", "Atheneum", "Aladdin", "Margaret K. McElderry", "Emily Bestler", "Howard Books", "Avid Reader",
  ],
  Planeta: [
    "Planeta", "Destino", "Seix Barral", "Booket", "Minotauro", "Timun Mas", "Tusquets", "Espasa", "Austral", "Ariel", "Paidós",
    "Crítica", "Temas de Hoy", "Martínez Roca", "Lunwerg", "Crossbooks", "Planeta Cómic", "Planeta Junior", "Planeta DeAgostini",
    "Círculo de Lectores", "Deusto", "Zenith", "Emecé", "Diana", "Joaquín Mortiz", "Libros Cúpula", "Geoplaneta",
    // Grup 62 (Periscopi since 2025)
    "Grup 62", "Edicions 62", "Empúries", "Columna", "Proa", "labutxaca", "La Butxaca", "Estrella Polar", "Periscopi",
  ],
  Editis: [
    "Robert Laffont", "Plon", "Belfond", "Julliard", "10/18", "Nathan", "Bordas", "Le Cherche Midi", "Presses de la Cité", "Fleuve",
    "Fleuve Noir", "Kero", "Perrin", "Solar", "Lizzie", "XO", "Le Robert", "Seghers", "NiL",
  ],
  Madrigall: [
    "Gallimard", "Folio", "Folio SF", "Flammarion", "J'ai lu", "Casterman", "Denoël", "Mercure de France", "P.O.L", "Futuropolis",
    "Gallimard Jeunesse", "Arthaud", "Autrement", "La Table Ronde",
  ],
  Mondadori: ["Mondadori", "Oscar Mondadori", "Arnoldo Mondadori", "Einaudi", "Piemme", "Sperling & Kupfer", "Rizzoli", "BUR", "Fabbri", "Frassinelli"],
  GeMS: ["Longanesi", "Garzanti", "Guanda", "Salani", "TEA", "Corbaccio", "Ponte alle Grazie", "Nord", "Chiarelettere", "Bollati Boringhieri", "Vallardi"],
  Feltrinelli: ["Feltrinelli", "Anagrama"],
  Holtzbrinck: ["S. Fischer", "Fischer", "Fischer Taschenbuch", "Rowohlt", "rororo", "Kiepenheuer & Witsch", "KiWi", "Droemer", "Knaur", "Droemer Knaur", "Kindler"],
  Bonnier: ["Carlsen", "Piper", "Ullstein", "List", "Thienemann", "arsEdition", "Berlin Verlag"],
  "Média-Participations": ["Abrams", "Harry N. Abrams", "Abrams ComicArts", "Dargaud", "Dupuis", "Le Lombard", "Kana", "Fleurus"],
  Disney: ["Disney Hyperion", "Disney Press", "Disney Lucasfilm Press", "Marvel"],
};

/** Words that don't tell houses apart: legal forms, "Editorial", "Books", formats. */
const NOISE = new Set(
  (
    "sa sau sl slu ltd limited llc inc incorporated co company corp corporation gmbh ag kg srl spa bv nv plc pty " +
    "editorial editoriales editorials ediciones edicions edizioni editions edition edicion edicio editora editores editors editrice " +
    "verlag verlage verlagsgruppe uitgeverij wydawnictwo books book publishing publishers publisher publications group grupo grup " +
    "libros llibres livros libri paperbacks paperback trade mass market digital ebooks the and y i e et und en"
  ).split(" "),
);

/** A house name reduced for matching: "Plaza Y Janes Editores S.A." and "Plaza & Janés" both give "plaza janes". */
export function houseKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/\b(s)\.\s?([al])\.?(\s?u\.?)?/g, " ") // "S.A.", "s. l.", "S.L.U."
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !NOISE.has(w))
    .join(" ");
}

/** Goodreads spellings that the key alone doesn't merge, to the house they mean. */
const ALIASES: Record<string, string> = {
  "penguin non classics": "penguin",
  "planeta cat": "planeta",
  "planeta destino": "destino",
  "minotauro avd": "minotauro",
  "del rey ballantine": "del rey",
  "ballantine del rey": "del rey",
  "signet classic": "signet classics",
  "harper perennial modern classics": "harper perennial",
  "mcd farrar straus giroux": "farrar straus giroux",
  "w w norton": "norton",
  "new american liibrary": "new american library",
};

/** How a few houses are written when the export's spellings vary. */
const DISPLAY: Record<string, string> = {
  "62": "Edicions 62",
  "plaza janes": "Plaza & Janés",
  penguin: "Penguin Books",
  "mai mes": "Mai Més",
  obscura: "Obscura",
  empuries: "Empúries",
  "del rey": "Del Rey",
  minotauro: "Minotauro",
  gigamesh: "Gigamesh",
  "farrar straus giroux": "Farrar, Straus and Giroux",
  "s s simon element": "Simon Element",
  destino: "Destino",
  "new american library": "New American Library",
};

const GROUP_OF = new Map<string, string>();
for (const [group, names] of Object.entries(GROUPS)) for (const n of names) GROUP_OF.set(houseKey(n), group);
/** Names containing these words belong to the group ("Penguin Bolsillo", "GPO Ed Random House Mondadori"). */
const CONTAINS: [string, string][] = [
  ["penguin", "Penguin Random House"],
  ["random house", "Penguin Random House"],
  ["alfaguara", "Penguin Random House"],
  ["harper", "HarperCollins"],
  ["harpercollins", "HarperCollins"],
  ["hachette", "Hachette"],
  ["little brown", "Hachette"],
  ["macmillan", "Macmillan"],
  ["simon schuster", "Simon & Schuster"],
  ["planeta", "Planeta"],
  ["gallimard", "Madrigall"],
  ["disney", "Disney"],
];

const SELF = /self[\s-]?pub|independently published|createspace|kindle direct|\bkdp\b|amazon digital|smashwords|\blulu\b|draft2digital|bookbaby|authorhouse|xlibris|iuniverse|wattpad|royal ?road|https?:|www\.|\.com\b|wordpress/i;

export interface House {
  key: string;
  /** The name as written (cleaned up): "Plaza & Janés", "Ace". */
  name: string;
  /** The big group it belongs to, or null for an independent house. */
  group: string | null;
}

export type Imprint = { kind: "house"; house: House } | { kind: "self" } | { kind: "unknown" };

/** Readable form of a raw name: no legal suffixes or stray punctuation. */
function tidy(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/,?\s*\b(S\.?\s?[AL]\.?(\s?U\.?)?|SL|SA|Ltd\.?|LLC|Inc\.?|GmbH|s\.a\.|s\.l\.)\s*$/i, "")
    .replace(/[\s.,;:]+$/, "")
    .trim();
}

function groupOf(key: string, lang: string | null): string | null {
  // "Mondadori" and "Pocket" mean different groups in different countries.
  if (key === "mondadori" && lang && /spanish|catalan|espa|catal/i.test(lang)) return "Penguin Random House";
  if (key === "pocket" && lang && /french|fran/i.test(lang)) return "Editis";
  const direct = GROUP_OF.get(key);
  if (direct) return direct;
  for (const [p, g] of CONTAINS) if (` ${key} `.includes(` ${p} `)) return g;
  return null;
}

/**
 * Which house published this edition. `author` spots self-published books whose publisher is the
 * author's own name; `lang` is the edition's language, for the few names used by two groups.
 */
export function imprintOf(publisher: string | null | undefined, author?: string | null, lang?: string | null): Imprint {
  const raw = (publisher ?? "").trim();
  if (!raw) return { kind: "unknown" };
  if (SELF.test(raw)) return { kind: "self" };
  let key = houseKey(raw);
  if (!key) return { kind: "unknown" };
  if (author && key === houseKey(author)) return { kind: "self" };
  key = ALIASES[key] ?? key;
  let group = groupOf(key, lang ?? null);
  // "Del Rey/Ballantine", "S&S/Simon Element": any part that is a known imprint.
  if (!group && /[/]/.test(raw)) {
    for (const part of raw.split("/")) {
      const g = groupOf(ALIASES[houseKey(part)] ?? houseKey(part), lang ?? null);
      if (g) { group = g; break; }
    }
  }
  return { kind: "house", house: { key, name: DISPLAY[key] ?? tidy(raw), group } };
}

/** The most common way a house is written among the user's books (so "Obscura editorial" and "Obscura Editorial, SL" show one name). */
export function displayName(names: string[]): string {
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
}
