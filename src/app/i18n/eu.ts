// Euskara
import type { Dict } from "./en";
import { num, pct, stars } from "./format";

/** Basque nouns stay the same after a number: 5 liburu. */
const pl = (n: number, word: string) => `${num(n)} ${word}`;
const months = ["urtarrila", "otsaila", "martxoa", "apirila", "maiatza", "ekaina", "uztaila", "abuztua", "iraila", "urria", "azaroa", "abendua"];
const monthsShort = ["urt.", "ots.", "mar.", "api.", "mai.", "eka.", "uzt.", "abu.", "ira.", "urr.", "aza.", "abe."];

/** Whether a number is read ending in a consonant (bat, bost, hamar, ehun), which changes the suffix: 2021eko but 2026ko. */
function endsInConsonant(n: number): boolean {
  const r = n % 100;
  if (r === 0) return n % 1000 !== 0; // ehun → eko, mila → ko
  if (r === 11) return false; // hamaika
  if (r % 10 === 1 || r % 10 === 5) return true; // bat, bost
  return r % 10 === 0 && (r / 10) % 2 === 1; // hamar, hogeita hamar...
}
/** "2026ko", "2021eko" */
const ko = (y: number) => `${y}${endsInConsonant(y) ? "eko" : "ko"}`;
/** "2026an", "2021ean" */
const an = (y: number) => `${y}${endsInConsonant(y) ? "ean" : "an"}`;
/** Genitive of a name: Gerarden, Anaren, Peterren. */
/** Dative of a name: Gerardi, Anari. */
const dat = (name: string) => (/[aeiou]$/i.test(name) ? `${name}ri` : `${name}i`);
const gen = (name: string) => (/[aeiou]$/i.test(name) ? `${name}ren` : /r$/i.test(name) ? `${name}ren` : `${name}en`);

function date(iso: string | null | undefined, withYear = false): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (d) return `${withYear ? `${ko(y)} ` : ""}${monthsShort[m - 1]} ${d}`;
  if (m) return `${ko(y)} ${months[m - 1]}`;
  return String(y);
}

export const eu: Dict = {
  langName: "Euskara",
  months,
  monthsShort,
  weekdays: ["astelehena", "asteartea", "asteazkena", "osteguna", "ostirala", "larunbata", "igandea"],
  weekdaysShort: ["al.", "ar.", "az.", "og.", "or.", "lr.", "ig."],
  date,
  list: (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} eta ${xs.at(-1)}`),
  genreNames: {
    Fantasy: "Fantasia", "Science Fiction": "Zientzia fikzioa", Classics: "Klasikoak", Fiction: "Fikzioa", Mystery: "Misterioa",
    Thriller: "Thrillerra", Horror: "Beldurra", Romance: "Amodiozkoa", "Historical Fiction": "Eleberri historikoa", "Literary Fiction": "Fikzio literarioa",
    Nonfiction: "Ez-fikzioa", "Young Adult": "Gazteentzat", Childrens: "Haurrentzat", Poetry: "Poesia", "Graphic Novels": "Eleberri grafikoa",
    Comics: "Komikiak", Manga: "Manga", Biography: "Biografia", Memoir: "Oroitzapenak", History: "Historia", Philosophy: "Filosofia",
    Psychology: "Psikologia", Science: "Zientzia", Crime: "Eleberri beltza", Magic: "Magia", Space: "Espazioa", Dystopia: "Distopia",
    Adventure: "Abentura", Humor: "Umorea", "Short Stories": "Ipuinak", Gothic: "Gotikoa", Paranormal: "Paranormala",
    "Epic Fantasy": "Fantasia epikoa", "High Fantasy": "Goi fantasia", "Urban Fantasy": "Hiri fantasia", "Dark Fantasy": "Fantasia iluna",
    "Magical Realism": "Errealismo magikoa", Contemporary: "Garaikidea", Drama: "Drama", Plays: "Antzerkia", Mythology: "Mitologia",
    "Time Travel": "Denbora bidaiak", "Post Apocalyptic": "Postapokaliptikoa", Aliens: "Estralurtarrak", War: "Gerra", Politics: "Politika",
    Feminism: "Feminismoa", "Coming Of Age": "Heltze eleberria", Essays: "Saiakera", Art: "Artea", Music: "Musika", Religion: "Erlijioa",
    "Self Help": "Autolaguntza", Travel: "Bidaiak", Suspense: "Suspensea", Detective: "Detektibeak", "Mystery Thriller": "Misterioa eta thrillerra",
    Novels: "Eleberriak", Literature: "Literatura", Satire: "Satira", "Fairy Tales": "Maitagarrien ipuinak",
  },

  all: {
    option: "Urte guztiak",
    hero: (name) => (name ? [gen(name), "irakurle bizitza", ""] : ["Zure", "irakurle bizitza", ""]),
    heroSub: (n) => `${pl(n, "liburu")} irakurrita, apalean amaitu zenituen ordenan. Bizkar altuago eta lodiagoak liburu luzeagoak dira.`,
    title: (name) => (name ? `${gen(name)} irakurle bizitza` : "Nire irakurle bizitza"),
    shareNote: "Esteka hau duen edonork ikus dezake laburpen hau, zure iruzkinak barne:",
    glanceLead: (books, pages, first) => [first ? `${first} urtetik hona ` : "", pl(books, "liburu"), " amaitu dituzu eta ", pl(pages, "orrialde"), " irakurri."],
    years: "liburu bat gutxienez duten urteak",
    yearsSub: (first, last) => `${first}–${last}`,
    busiest: "liburu zure urterik onenean",
    busiestSub: (year, pages) => `${year}, ${pl(pages, "orrialde")}`,
    perYear: "Urtero amaitutako liburuak",
    perYearTip: (year, n, pages) => `<b>${year}</b><br>${pl(n, "liburu")}, ${pl(pages, "orrialde")}`,
    undated: (n) => `${num(n)} liburuk ez ${n === 1 ? "du" : "dute"} «irakurtze-datarik»: guztizkoetan zenbatzen dira, baina ez dataren araberako grafikoetan.`,
    rhythmLead: (year, n) => ["Zure urterik onena ", String(year), ` izan zen, ${pl(n, "liburu")}rekin.`],
    byMonth: "Liburuak hilabeteka, urte guztiak batera",
    ratingByYear: "Zure batez besteko balorazioa urteka",
    ratingYearTip: (year, avg, n) => `<b>${year}</b><br>batez beste ${stars(avg, 2)}, ${pl(n, "liburu")}`,
    toReadLead: (n) => ["", pl(n, "liburu"), " zain daude zure Irakurri nahi apalean."],
  },

  common: {
    andMore: (n) => `eta beste ${num(n)}`,
    books: (n) => pl(n, "liburu"),
    pages: (n) => pl(n, "orrialde"),
    authors: (n) => pl(n, "egile"),
    finished: (when) => `amaituta: ${when}`,
    days: (n) => pl(n, "egun"),
    language: "Hizkuntza",
    year: "Urtea",
  },

  support: {
    title: "Gustatu zaizu zure laburpena?",
    text: "Zure urtea liburuetan doakoa da, iragarkirik gabea, eta nire denbora librean egiten dut. Kafe batek zerbitzaria ordaintzen eta kapitulu berriak gehitzen laguntzen du.",
    button: "Gonbida nazazu kafe batera",
    small: "Gustatzen zaizu? Kafe batera gonbida nazakezu",
  },
  app: {
    brand: "Zure urtea liburuetan",
    share: "Partekatu",
    creatingLink: "Esteka sortzen…",
    linkCopied: "Esteka kopiatuta",
    shared: "Partekatuta",
    makeOwn: "Egin zurea",
    shareNote: (year) => `Esteka hau duen edonork ikus dezake laburpen hau, zure ${ko(year)} iruzkinak barne:`,
    shareError: "Ezin izan da esteka sortu orain. Saiatu berriro minutu batean.",
    shareLimited: "Esteka asko sortu dira azkenaldian. Saiatu berriro geroxeago.",
    shareTooBig: "Laburpen hau handiegia da esteka batekin partekatzeko. Saiatu urte bakar bat partekatzen «Urte guztiak» aukeraren ordez.",
    /** Description shown when a shared link is previewed in a chat app. */
    previewDesc: (books: string, pages: string) => `${books} eta ${pages}. Ikusi laburpen osoa, edo egin zurea Goodreadseko esportazioarekin.`,
    hero: (name) => (name ? [gen(name), "liburuetan"] : ["Zure", "liburuetan"]),
    heroSub: (n) => `${pl(n, "liburu")}, apalean amaitu zenituen ordenan. Bizkar altuago eta lodiagoak liburu luzeagoak dira.`,
    noBooks: (year) => `${an(year)} ez dago «irakurtze-data» duen libururik. Aukeratu beste urte bat goian.`,
    enrichFailed: "Ezin izan dira Goodreadsetik liburuen xehetasunak kargatu (azalak, generoak, hizkuntzak, kokalekuak, sariak), eta kapitulu batzuk ohi baino meheagoak dira. Orria berriro kargatzeak konpondu ohi du.",
    enrichPartial: "Liburuen xehetasun batzuk ezin izan dira kargatu, eta kapitulu batzuk ohi baino meheagoak dira. Orria berriro kargatzeak konpondu ohi du.",
    contents: "Aurkibidea",
    footer: "Goodreadseko liburutegiaren esportazioan, Goodreadseko liburu orrietan eta Wikidatako egileen datuetan oinarrituta. Hitz eta ordu kopuruak gutxi gorabeherakoak dira. Ez du Goodreadsekin loturarik.",
    titleMine: (name, year) => (name ? `${gen(name)} ${year} liburuetan` : `Nire ${year} liburuetan`),
    titleShared: (name, year) => (name ? `${gen(name)} ${year} liburuetan` : `${year} liburuetan`),
    buildFailed: "Zerbait gaizki joan da laburpena sortzean. Saiatu berriro minutu batean.",
    sharedFailed: "Esteka hau ez dago edo iraungi egin da.",
  },

  home: {
    title: "Zure irakurketa urtea, kapituluz kapitulu.",
    intro: "Utzi hemen zure Goodreads esportazioa eta irakurritakoari buruzko dozena bat kapitulu izango dituzu: zure erritmoa, zure balorazioak besteenen aldean, zure egileak nongoak diren, idatzi zutenean zenbat urte zituzten, zein hizkuntzatan irakurtzen duzun eta askoz gehiago.",
    step1: ["Goodreadsen, ireki ", "Import and export", " (Nire liburuak → Tresnak, ezkerreko zutabean)."],
    step2: ["Sakatu ", "Export Library", ". Minutu baten buruan esteka bat agertuko da botoiaren azpian: deskargatu fitxategi hori."],
    step3: "Utzi hemen.",
    nameLabel: "Zure izena, izenbururako (aukerakoa)",
    namePlaceholder: "adib. Gerard",
    dropTitle: "Liburuen itzulketa",
    dropText: ["Utzi ", " hemen, edo sakatu aukeratzeko."],
    privacy: "Zure fitxategia zure nabigatzailean irakurtzen da eta ez da inora igotzen. Liburuen IDak eta egileen izenak bakarrik bidaltzen dira azalak, generoak eta egileen datuak bilatzeko. Laburpena partekatzen baduzu, kopia bat gordetzen da esteka ibil dadin. Ez du Goodreadsekin loturarik.",
    openLast: "Ireki nire azken laburpena",
    useOther: "Erabili beste fitxategi bat",
    errors: {
      empty: "Fitxategia hutsik dago.",
      notExport: "Honek ez dirudi Goodreadseko liburutegiaren esportazio bat. Erabili Nire liburuak → Import and export → Export Library-ko fitxategia.",
      noBooks: "Ez dago libururik fitxategi honetan.",
      noYears: "Zure esportazioan ez dago «irakurtze-data» duen libururik, beraz ez dago laburtzeko urterik.",
      unreadable: "Ezin izan da fitxategia irakurri.",
    },
  },

  loading: {
    books: (done, total) => (total ? `Liburu bakoitza irekitzen (${done}/${total})` : "Liburu bakoitza irekitzen"),
    authors: "Egileak bilatzen",
    writing: "Zure laburpena idazten",
    opening: "Laburpena irekitzen",
    note: "Lehen aldian pixka bat gehiago behar da; gero, liburuak eta egileak gordeta geratzen dira.",
  },

  chapter: {
    n: (n) => `${n}. kapitulua`,
    save: "Gorde irudia",
    saving: "Gordetzen…",
    saveLabel: (n) => `Gorde ${n}. kapitulua irudi gisa`,
    saveError: "Ezin izan da irudia sortu. Saiatu berriro orria guztiz kargatu ondoren.",
  },

  titles: {
    glance: "Urtea begirada batean",
    rhythm: "Zure irakurketa erritmoa",
    critic: "Zu, kritikaria",
    books: "Liburuak berak",
    authors: "Liburuen atzeko pertsonak",
    languages: "Hizkuntzak eta itzulpenak",
    genres: "Generoak, lekuak eta sariak",
    reviews: "Zure hitzekin",
    toRead: "Irakurtzeko pila",
    taste: "Nola aldatu den zure gustua",
    bingo: "Irakurketa bingoa",
    awards: "Sari gaua",
    friends: "Zu eta lagun bat",
  },

  shelf: {
    label: (n) => `${pl(n, "liburu")}, amaitu zenituen ordenan`,
    tip: (pages, rating, finished) => `${pages ? `${pl(pages, "orrialde")} · ` : ""}${rating ? `${stars(rating)} · ` : ""}amaituta: ${finished}`,
  },

  glance: {
    lead: (books, pages, year) => [`${an(year)} `, pl(books, "liburu"), " amaitu dituzu eta ", pl(pages, "orrialde"), " irakurri."],
    words: "hitz, gutxi gorabehera",
    wordsSub: "orrialdeko 275 hitz inguru",
    hours: "irakurketa ordu",
    hoursSub: "minutuko 250 hitz",
    stack: "garai, liburuak pilatuko bazenitu",
    vsLast: (year) => `liburu, ${year}. urtearekin alderatuta`,
    vsLastSub: (books, pages) => `${pl(books, "liburu")} eta ${pl(pages, "orrialde")} urte hartan`,
    missingPages: (n) => `${num(n)} liburuk ez ${n === 1 ? "du" : "dute"} orrialde kopururik Goodreadsen, eta ez ${n === 1 ? "da" : "dira"} guztizkoan sartu.`,
    things: {
      mug: ["kafe katilu bat", "kafe katilu baten"],
      cat: ["lotan dagoen katu bat", "lotan dagoen katu baten"],
      hydrant: ["suteetarako ur-hartune bat", "ur-hartune baten"],
      table: ["sukaldeko mahai bat", "sukaldeko mahai baten"],
      guitar: ["gitarra bat", "gitarra baten"],
      child: ["hamar urteko ume bat", "hamar urteko ume baten"],
      adult: ["heldu bat", "heldu baten"],
      doorway: ["ate bat", "ate baten"],
      hoop: ["saskibaloi saski bat", "saskibaloi saski baten"],
      giraffe: ["jirafa bat", "jirafa baten"],
      house: ["hiru solairuko etxe bat", "hiru solairuko etxe baten"],
    },
    compare: (kind, ratio, thing) => (kind === "times" ? `${num(ratio, 1)} × ${thing[0]}` : kind === "percent" ? `${thing[1]} ${pct(ratio)}` : `${thing[0]} gutxi gorabehera`),
  },

  rhythm: {
    leadMany: (max, months) => [`Hilabete batean gehienez ${pl(max, "liburu")} amaitu zenituen, ${num(months)} hilabete desberdinetan`],
    leadTop: (names, n, several) => [several ? "Zure hilabeterik irakurleenak: " : "Zure hilabeterik irakurleena: ", names, `, ${several ? "bakoitzean " : ""}${pl(n, "liburu")}`],
    leadAvg: (days) => ["; liburu batek batez beste ", pl(Math.round(days), "egun"), " behar izan zituen"],
    leadNone: "Aurten ez dago amaiera datarik, beraz oraindik ez dago erritmorik erakusteko.",
    perMonth: "Hilabetero amaitutako liburuak",
    perMonthNote: "Pasa sagua hilabete baten gainetik orrialdeak ere ikusteko.",
    monthTip: (month, n, pages) => `<b>${month}</b><br>${pl(n, "liburu")}, ${pl(pages, "orrialde")}`,
    timeline: "Liburu bakoitza, lehen orrialdetik azkenera",
    timelineNote: (mark) => `Marra bakoitza liburu bat da. Zirkuluak hasiera datarik gabeko liburuak dira.${mark ? " Marra moreak zure egunik beteena markatzen du." : ""}`,
    calendar: "Liburu bakoitza, amaitu zenuen hilabetean",
    gap: "Bi libururen arteko etenik luzeena",
    gapDays: (n) => pl(n, "egun"),
    gapText: (before, date, after) => ["", before, ` (${date}) eta `, after, " artean."],
    open: "Aldi berean irekitako liburu gehien",
    openText: (date, titles) => `${date}: ${titles}.`,
    fastest: "Azkarren irakurritakoa",
    fastestNote: (ppd, days) => `egunean ${num(ppd)} orrialde, ${num(days)} egunean amaituta`,
    slowest: "Patxadaz",
    slowestNote: (days) => `${pl(days, "egun")} hasieratik amaierara`,
    pace: "Erritmoa: lehen seihilekoa eta bigarrena",
    paceNote: (dir) => `orrialde egunean. Urteak aurrera egin ahala, ${dir === "up" ? "azkartu egin zinen" : dir === "down" ? "moteldu egin zinen" : "erritmo berari eutsi zenion"}.`,
    weekend: "Asteburuan amaituak",
    weekendNote: "zure liburuetatik. Asteburua astearen % 29 da.",
    weekday: "Zein egunetan amaitzen dituzun liburuak",
    seasons: "Irakurketa urtaroka",
    seasonNames: { winter: "Negua", spring: "Udaberria", summer: "Uda", autumn: "Udazkena" },
    mostly: (genre) => `batez ere ${genre}`,
    seasonAvg: (r) => `batez beste ${num(r, 1)}★`,
  },

  critic: {
    leadGap: (gap) => ["Zure balorazioak Goodreadseko batez bestekotik ", `${num(Math.abs(gap), 2)} izar ${gap < 0 ? "behera" : "gora"}`, " daude."],
    leadInLine: ["Zure balorazioak Goodreadseko batez bestekoarekin ", "bat datoz", "."],
    leadRated: (n) => `Aurten ${pl(n, "liburu")} baloratu dituzu.`,
    leadNone: "Aurten ez duzu libururik baloratu.",
    avg: "zure batez besteko balorazioa",
    crowd: "liburu berberen Goodreadseko batez bestekoa",
    five: () => "bost izarreko liburu",
    unrated: "baloratu gabe",
    howRated: "Nola baloratu duzun",
    vsCrowd: "Zu beste guztien aurka",
    vsCrowdNote: "Puntu bakoitza liburu bat da. Marraren gainean, zuri gehiago gustatu zitzaizun Goodreadsen baino.",
    axis: "Goodreadseko batez bestekoa",
    sameAsCrowd: "besteek bezala",
    likedMore: "Zuri gehiago gustatu zitzaizun",
    likedLess: "Zuri gutxiago gustatu zitzaizun",
    agree: "Gutxi gorabehera ados",
    dotTip: (you, gr) => `Zu: ${stars(you)} · Goodreads: ${stars(gr, 2)}`,
    lovedIt: "Zuri asko gustatu zitzaizun, besteei ez",
    everyoneButYou: "Guztiei gustatu zitzaien, zuri izan ezik",
    youVs: (you, gr) => `Zu ${stars(you)}, Goodreads ${stars(gr, 2)}`,
    gem: "Altxor ezkutua",
    gemNote: (r, n) => `zuk ${stars(r)}, Goodreadsen ${pl(n, "balorazio")} bakarrik`,
    byMonth: "Zure batez besteko balorazioa hilabeteka",
    monthTip: (month, avg, n) => `<b>${month}</b><br>batez beste ${stars(avg, 2)}, ${pl(n, "liburu")}`,
    monthNone: (month) => `<b>${month}</b><br>Ez dago baloratutako libururik`,
    lengthUp: "Zenbat eta luzeagoa liburua, orduan eta gehiago gustatu zitzaizun.",
    lengthDown: "Liburu laburragoek jaso zituzten zure balorazio onenak.",
    lengthNone: "Liburuaren luzerak ez zuen ia eraginik izan zure balorazioan.",
  },

  books: {
    lead: (pages, age) =>
      pages && age != null
        ? ["Zure batez besteko liburuak ", pl(Math.round(pages), "orrialde"), " zituen eta ", `${num(Math.round(age))} urte`, " irakurri zenuenean."]
        : pages
          ? ["Zure batez besteko liburuak ", pl(Math.round(pages), "orrialde"), " zituen."]
          : ["Honelakoak ziren zure liburuak."],
    length: "Luzera",
    lengths: { short: "Laburrak", medium: "Ertainak", long: "Luzeak", brick: "Adreiluak" },
    lengthDetail: { short: "200 orrialde baino gutxiago", medium: "200–399", long: "400–599", brick: "600+" },
    shortest: "Laburrena",
    longest: "Luzeena",
    written: "Noiz idatzi ziren",
    recent: (n, y1, y2) => `${num(n)} ${y1} edo ${y2} urteetan argitaratu ziren.`,
    decade: (d) => (d < 0 ? `K.a. ${-d}` : `${d}ko hamarkada`),
    oldest: "Zaharrena",
    newest: "Berriena",
    firstPublished: (y) => `lehen argitalpena: ${y}`,
    mainstream: "Ezaguna ala gutxiengoarena?",
    mainstreamNote: "Goodreadsen liburu bakoitza zenbat pertsonak baloratu duten.",
    stripNote: (median) => `Zure liburu tipikoa: ${median == null ? "–" : num(Math.round(median))} balorazio. Ezkerrean gutxiengoarena, eskuinean denek irakurtzen dutena.`,
    stripTip: (n) => pl(n, "balorazio"),
    format: "Formatua",
    formats: { print: "Paperean", ebook: "Liburu elektronikoa", audiobook: "Audioliburua", other: "Bestelakoa" },
    seriesOr: "Saila ala liburu bakarra",
    inSeries: "Sail baten zati",
    standalone: "Liburu bakarra",
    series: "Irakurri dituzun sailak",
    seriesNote: (n, upTo) => `${num(n)} aurten${upTo ? `, ${upTo}. liburura iritsi zara` : ""}`,
    rereads: "Berrirakurketak",
    readBefore: "lehenago irakurria",
  },

  authors: {
    lead: (count, newCount, history) => ["", pl(count, "egile"), " irakurri dituzu", history ? ", eta horietatik " : "", history ? `${num(newCount)}` : "", history ? " berriak ziren zuretzat." : "."],
    wikiFailed: "Ezin izan dira orain Wikidatako egileen datuak kargatu, eta generoa, nazionalitatea eta adina falta dira. Kargatu berriro orria berriz saiatzeko.",
    mostRead: (name) => `${gen(name)} liburuak, gehien irakurri duzun egilea`,
    loyal: "zure liburuetatik aurten behin baino gehiagotan irakurri dituzun egileenak dira",
    aliveDead: "egile bizirik / hilda",
    gender: "Egileak generoaren arabera",
    genderNote: "Egileka zenbatuta, Wikidataren arabera. Ezezaguna esan nahi du egilea ez dagoela Wikidatan edo ez duela generorik adierazita. Ez da ezer asmatzen izenetik.",
    genders: { female: "Emakumeak", male: "Gizonak", "non-binary": "Ez-bitarrak", other: "Bestelakoa", unknown: "Ezezaguna" },
    genderRating: (parts) => `Zure batez besteko balorazioa: ${parts}.`,
    genderRatingPart: (g, avg) => `${{ female: "emakumeak", male: "gizonak", "non-binary": "egile ez-bitarrak" }[g] ?? g} ${stars(avg, 2)}`,
    countries: "Nongoak diren zure egileak",
    countriesNote: "Herritartasuna Wikidataren arabera. Pasa sagua herrialde baten gainetik nor den ikusteko.",
    notOnMap: (list) => `Mapatik kanpo: ${list}.`,
    age: "Zenbat urte zituen egileak liburua idatzi zuenean",
    ageNote: "Egilearen adina liburua lehen aldiz argitaratu zen urtean. Egilea hil ondoren argitaratutako liburuak kanpoan geratzen dira.",
    ageShort: (lo) => (lo === 0 ? "30 baino gutxiago" : lo >= 70 ? "70+" : `${lo}–${lo + 9}`),
    ageLong: (lo) => (lo === 0 ? "30 urte baino gutxiago" : lo >= 70 ? "70 urte edo gehiago" : `${lo} eta ${lo + 9} urte artean`),
    ageInline: (lo) => (lo === 0 ? "30 urte baino gazteagoen" : lo >= 70 ? "70 urte edo gehiagoko" : `${lo} eta ${lo + 9} urte arteko`),
    ageTip: (lo, n, avg) =>
      `<b>${lo === 0 ? "30 urte bete aurretik idatziak" : lo >= 70 ? "70 urterekin edo geroago idatziak" : `${lo} eta ${lo + 9} urte artean idatziak`}</b><br>${pl(n, "liburu")}${avg != null ? `<br>batez beste ${stars(avg, 2)}` : ""}`,
    ageRating: "Zure batez besteko balorazioa egilearen adinaren arabera",
    rated: (n) => `${num(n)} baloratuta`,
    favouriteAge: (label) => ["Hobekien baloratu dituzunak ", label, " egileen liburuak dira."],
    ageUp: "Zenbat eta zaharragoa egilea idaztean, orduan eta gehiago gustatzen zitzaizun.",
    ageDown: "Egile gazteagoen liburuak gustatzen zitzaizkizun gehiago.",
    ageNone: "Egilearen adinak ez zuen ia eraginik izan liburu bat zenbat gustatu zitzaizun.",
    avgAge: (n) => ["Batez beste, zure egileek ", `${num(Math.round(n))} urte`, " zituzten liburua argitaratu zenean."],
    youngest: "Egilerik gazteena",
    oldest: "Egilerik zaharrena",
    wasAge: (name, age) => `${name}: ${age} urte`,
    topAuthors: "Gehien irakurritako egileak",
    found: (k, n) => `${pl(n, "egile")}tik ${num(k)} aurkitu dira Wikidatan.`,
  },

  languages: {
    lead: (n, share) => (share != null ? ["", pl(n, "hizkuntza"), "tan irakurri duzu, eta zure liburuen ", pct(share), " itzulpenak ziren."] : ["", pl(n, "hizkuntza"), "tan irakurri duzu."]),
    leadNone: "Oraingoan ezin izan da Goodreadsetik edizio bakoitzaren hizkuntza kargatu.",
    readIn: "Irakurtzen duzun hizkuntza",
    readInNote: "Zure apaleko edizioaren hizkuntza.",
    originalOr: "Jatorrizkoa ala itzulia",
    originalOrNote: "Zure edizioaren hizkuntza egileak idazten dituen hizkuntzekin alderatuta kalkulatua (Wikidata).",
    original: "Jatorrizkoan irakurria",
    translated: "Itzulia",
    flows: "Nondik zetozen zure itzulpenak",
    originals: "Irakurri duzun guztiaren jatorrizko hizkuntzak",
  },

  genres: {
    lead: (top1, top2, word, score) => ["Zure urtea ", top1, top2 ? ` aldera joan zen, gero ${top2}. ` : " aldera joan zen. ", `Irakurle ${word} zara`, score != null ? ": " : "", score != null ? `${score}/100` : "", score != null ? " aniztasunean." : "."],
    leadNone: "Oraingoan ezin izan dira generoak Goodreadsetik kargatu.",
    variety: (score) => (score >= 75 ? "oso eklektikoa" : score >= 50 ? "nahiko anitza" : score >= 30 ? "nahiko zentratua" : "oso zentratua"),
    top: "Genero nagusiak",
    topNote: "Liburu bakoitzak behin zenbatzen du Goodreadseko bere hiru genero nagusietako bakoitzerako.",
    byRating: "Zure batez besteko balorazioa generoka",
    byMonth: "Generoak urtean zehar",
    heatTip: (genre, month, n) => `<b>${genre}</b> · ${month}<br>${pl(n, "liburu")}`,
    places: "Istorioek nora eraman zaituzten",
    placesNote: "Goodreadsek zure liburuetarako adierazten dituen kokalekuak. Moreak ez daude benetako inongo herrialdetan, normalean asmatuak direlako.",
    placeTip: (name, n, books, more) => `<b>${name}</b><br>${pl(n, "liburu")}<br><span class="dim">${books.join("<br>")}${more ? `<br>eta beste ${num(more)}` : ""}</span>`,
    awards: "Saritutako irakurketak",
    awardsNote: (won, all) => `Zure liburuetatik ${num(won)}k sari bat irabazi zuten gutxienez; ${num(all)} irabazle edo hautagai izan ziren.`,
    award: (won, name, category, year, more) => `${name}${category ? `, ${category}` : ""}${year ? ` (${year})` : ""}: ${won ? "irabazlea" : "hautagaia"}${more ? `, eta beste ${num(more)}` : ""}`,
  },

  reviews: {
    lead: (n, words) => ["", pl(n, "liburu"), "ri buruzko iruzkinak idatzi dituzu, guztira ", pl(words, "hitz"), "."],
    leadNone: "Aurten ez dago iruzkinik. Liburuek barkatuko dizute.",
    share: "zure liburuetatik iruzkina dute",
    avgWords: "hitz batez besteko iruzkin batean",
    longestWords: "hitz zure iruzkinik luzeenean",
    words: "Behin eta berriz itzultzen zaren hitzak",
    wordsNote: "Iruzkin batean baino gehiagotan agertzen diren hitzak; zenbat eta handiagoa, orduan eta iruzkin gehiagotan.",
    longest: "Zure iruzkinik luzeena",
    on: (title, rating) => ["", title, `: ${rating ? stars(rating) : "baloratu gabe"}`],
    moreWhenLow: (low, high) => `Gehiago idazten duzu etsita zaudenean: ${num(low)} hitz balorazio baxuko liburuentzat, ${num(high)} asko gustatu zitzaizkizunentzat.`,
    moreWhenHigh: (high, low) => `Gehiago idazten duzu maite dituzun liburuez: ${num(high)} hitz 4★ edo gehiagokoentzat, ${num(low)} gainerakoentzat.`,
    same: "Gutxi gorabehera berdin idazten duzu, liburua gustatu ala ez.",
  },

  toRead: {
    grew: (net, added, read) => ["Zure Irakurri nahi apala ", `${num(net)} hazi da`, `: ${pl(added, "liburu")} gehitu dituzu eta ${num(read)} amaitu.`],
    shrank: (read, added) => ["", "Zure irakurtzeko pila txikitu duzu", `: ${pl(read, "liburu")} irakurrita${added ? `, ${num(added)} bakarrik gehituta` : " eta bat ere ez gehituta"}.`],
    even: (n) => ["Irakurri adina liburu gehitu dituzu: ", num(n), "."],
    fallback: "Hona hemen liburuek zenbat itxaron dizuten.",
    added: (year) => `liburu Irakurri nahi apalera gehituta ${an(year)}`,
    waiting: "oraindik apalean zain",
    patient: "liburu, apalera gehitu eta hilabete baino gehiagora irakurriak",
    wait: "Merezi izan zuen itxaroteak",
    waitNote: "Liburu bat Goodreadsera gehitzen duzunetik amaitzen duzun arteko denbora.",
    addedOn: (date) => `gehituta: ${date}`,
    waited: (days) => `${days >= 730 ? `${Math.floor(days / 365)} urte` : days >= 365 ? "urtebete baino gehiago" : days >= 60 ? `${Math.round(days / 30)} hilabete` : pl(days, "egun")} itxaron zuen`,
    nudge: "Denbora gehien daramana zain",
    nudgeSince: (date) => `zure Irakurri nahi apalean · gehituta: ${date}`,
    nudgeText: "Oso pazientzia handia izan du zurekin. Ez al da ireki beharreko unea?",
    stillWaiting: (days) => `${days >= 730 ? `${Math.floor(days / 365)} urte` : days >= 365 ? "urtebete baino gehiago" : days >= 60 ? `${Math.round(days / 30)} hilabete` : pl(days, "egun")} zain`,
    dnf: "Amaitu gabeak",
    dnfNote: "Bizitza laburregia da.",
    favourites: (name) => `«${name}» apalera gehituak`,
    favouritesNote: "Aurtengo liburuak, zure gogokoen apalera iritsi direnak.",
  },

  awards: {
    lead: (name) => ["Aurten ", name, " izan zara."],
    withABit: "Pixka bat ere:",
    honours: "Urteko ohoreak",
    personas: {
      timeTraveller: ["Denboran Bidaiaria", "Zure liburuak, batez beste, zu baino hamarkadak zaharragoak ziren."],
      polyglot: ["Poliglota", "Hizkuntza batetik bestera igarotzen zara ezer ez balitz bezala."],
      harshCritic: ["Kritikari Zorrotza", "Batez bestekotik oso behera baloratzen duzu. Liburuek irabazi egin behar dute."],
      generousHeart: ["Bihotz Eskuzabala", "Batez bestekotik gora baloratzen duzu. Liburu bakoitzaren alde ona ikusten duzu."],
      brickLifter: ["Adreilu Altxatzailea", "Liburu luzeek ez zaituzte beldurtzen."],
      seriesDevotee: ["Sailen Zalea", "Saga bat hasten duzunean, bukaeraraino."],
      explorer: ["Esploratzailea", "Genero asko, herrialde asko, inoiz ez bidaia bera."],
      indieScout: ["Altxor Ehiztaria", "Gehienek oraindik aurkitu ez dutena irakurtzen duzu."],
      speedReader: ["Irakurle Azkarra", "Liburu bat egun gutxitan amaitzen duzu."],
      marathoner: ["Maratoilaria", "Irakurketa urte izugarria."],
      loyalFan: ["Zale Leiala", "Egile bat gustatzen zaizunean, dena irakurtzen duzu."],
      steadyReader: ["Irakurle Iraunkorra", "Irakurketa urte orekatua eta jakin-minez betea."],
    },
    trait: (name) => name,
    superlatives: {
      marathon: ["Maratoia", "Libururik luzeena"],
      sprint: ["Esprinta", "Azkarren irakurritakoa"],
      crowdPleaser: ["Publikoaren Kuttuna", "Goodreadseko batez besteko altuena"],
      underdog: ["Ustekabekoa", "Goodreadsen balorazio gutxien dituena"],
      fossil: ["Fosila", "Libururik zaharrena"],
      plotTwist: ["Bira", "Beste guztiei baino askoz gehiago gustatu zitzaizun"],
      firstFive: ["Lehen Bost Izarrak", "Aurtengo zure lehen bost izarreko irakurketa"],
    },
    note: (id, value, extra) => {
      const v = typeof value === "number" ? value : 0;
      switch (id) {
        case "marathon": return pl(v, "orrialde");
        case "sprint": return `egunean ${num(v)} orrialde`;
        case "crowdPleaser": return `batez beste ${num(v, 2)}`;
        case "underdog": return pl(v, "balorazio");
        case "fossil": return `${value}`;
        case "plotTwist": return `${stars(v)} / ${stars(extra ?? 0, 2)}`;
        case "firstFive": return `amaituta: ${date(String(value ?? ""))}`;
        default: return "";
      }
    },
    thisYear: (year, n) => [`Erritmo honetan, ${year} urtea `, pl(n, "liburu"), " ingururekin itxiko duzu."],
    nextYear: (year, n, pages) => [`${ko(year)} iragarpena: `, pl(n, "liburu"), ` inguru eta ${pl(pages, "orrialde")}.`],
  },

  friends: {
    lead: (me, them, score, verdict) => [`${me ?? "Zu"} eta ${them ?? "zure laguna"}: `, `% ${num(score)} bateragarriak`, `. ${verdict}.`],
    intro: "Alderatu zure apala lagun batenarekin: liburu komunak, zenbateraino zauden ados eta zer irakurri ondoren.",
    you: "Zu",
    yourFriend: "Zure laguna",
    linkLabel: "Bere laburpenaren esteka",
    compare: "Alderatu",
    opening: "Irekitzen…",
    fileLabel: "Edo bere Goodreads esportazioa",
    fileButton: "Aukeratu bere CSV fitxategia",
    badLink: "Itsatsi zure lagunaren laburpenaren esteka, adibidez …/r/abc123xyz9",
    openFailed: "Ezin izan da laburpen hori ireki.",
    fileFailed: "Ezin izan da fitxategia irakurri.",
    verdicts: ["Liburutegiaren kontrako muturretan", "Apal desberdinak", "Zerbait komunean", "Oso bateragarriak", "Irakurle arima bikiak"],
    common: (shared, me, mine, them, theirs) => [pl(shared, "liburu"), ` komunean. ${me ?? "Zu"}: ${num(mine)}, ${them ?? "zure laguna"}: ${num(theirs)}.`],
    agreement: (n, diff) => [`Biok baloratu dituzuen ${num(n)} liburuetan, batez beste `, `${num(diff, 2)} izar`, "eko aldea duzue."],
    both: "Biok irakurri dituzuen liburuak",
    fight: "Zuen desadostasunik handiena",
    fightLine: (me, r1, them, r2) => `${me ?? "Zu"} ${stars(r1)}, ${them ?? "zure laguna"} ${stars(r2)}`,
    forMe: (them) => `${them ?? "Zure laguna"}: zuretzako gomendioak`,
    forThem: (them) => `Zure gomendioak: ${them ?? "zure laguna"}`,
    theirPicks: "Bere 4★ eta 5★ liburuak, zuk irakurri ez dituzunak.",
    yourPicks: "Zure 4★ eta 5★ liburuak, berak irakurri ez dituenak.",
    gaveMine: (me, r) => `${me ?? "Zu"}: ${stars(r)}`,
    gaveTheirs: (them, r) => `${them ?? "Zure laguna"}: ${stars(r)}`,
    ringLabel: (score) => `% ${num(score)}`,
  },

  bingo: {
    lead: (filled, bingos, blackout) =>
      blackout
        ? ["Kartoi betea: ", "lauki guztiak", " markatuta."]
        : bingos
          ? ["24 laukitatik ", `${num(filled)} markatu dituzu`, " eta ", `${num(bingos)} bingo`, " lortu."]
          : ["24 laukitatik ", `${num(filled)} markatu dituzu`, ". Oraindik bingorik ez."],
    note: "Kartoia bera betetzen da amaitu dituzun liburuekin. Pasa sagua lauki baten gainetik zein liburu zenbatzen diren ikusteko.",
    inLine: "Bingo baten zati",
    notYet: "Oraindik libururik ez",
    free: ["Lauki librea", "Irakurri duzu. Horrek ere balio du."],
    squares: {
      long: ["500+ orrialde", "500 orrialde baino gehiagoko liburua"],
      short: ["150 orrialde baino gutxiago", "150 orrialde baino gutxiagoko liburua"],
      old: ["1900 baino lehen", "1900 baino lehen argitaratua"],
      fresh: ["Berri-berria", "Argitaratu zen urtean edo hurrengoan irakurria"],
      translated: ["Itzulia", "Itzulpenean irakurria"],
      unknownLang: ["Hizkuntza berria", "Ezer irakurri ez duzun hizkuntza batean idatzia"],
      woman: ["Emakume batena", "Emakume batek idatzia"],
      youngAuthor: ["Egile gaztea", "Egileak 30 urte baino gutxiago zituen argitaratzean"],
      lateAuthor: ["Beste garai batekoa", "Egilea zuk irakurri baino 50 urte baino gehiago lehenago hil zen"],
      seriesLater: ["Sailean sakon", "Sail bateko 3. liburua edo hurrengoak"],
      award: ["Saritua", "Literatura sari bat irabazi zuen"],
      hidden: ["Altxor ezkutua", "1.000 balorazio baino gutxiago Goodreadsen"],
      everyone: ["Denek irakurri dute", "500.000 balorazio baino gehiago Goodreadsen"],
      invented: ["Mundu asmatua", "Existitzen ez den leku batean gertatzen da"],
      fiveStars: ["Bost izar", "Zuk 5 izar eman zenizkion liburua"],
      lowStars: ["Ez zen zuretzat", "Zuk 2 izar edo gutxiago eman zenizkion liburua"],
      oneDay: ["Egun batean", "Egun berean hasi eta amaitua"],
      slow: ["Su motelean", "Hilabete baino gehiago behar izan zenuen"],
      waited: ["Azkenean", "Urtebete baino gehiago egon zen zure apalean zain"],
      reread: ["Berrirakurketa", "Lehenago irakurritako liburua"],
      audio: ["Audioliburua", "Audioliburu gisa entzuna"],
      nonfiction: ["Ez-fikzioa", "Historia, zientzia, oroitzapenak edo saiakera"],
      graphic: ["Komikia", "Komikia, manga edo eleberri grafikoa"],
      review: ["Iruzkinduta", "20 hitz edo gehiagoko iruzkina idatzi zenuen"],
    },
  },

  palette: {
    title: "Zure urtea koloretan",
    note: "Azal bakoitzaren kolore nagusia, liburuak amaitu zenituen ordenan.",
    loading: "Zure azalen koloreak irakurtzen…",
    mostly: (name) => ["Zure urtea batez ere ", name, " izan zen."],
    swatchTip: (name, share) => `<b>${name}</b><br>zure azaletako kolorearen ${share}`,
    noCovers: (n) => `${num(n)} liburuk ez ${n === 1 ? "du" : "dute"} azalik Goodreadsen.`,
  },

  colours: {
    name: (tone, hue) => (tone ? `${hue} ${tone}` : hue),
    tones: { dark: "iluna", deep: "bizia", light: "argia", pale: "zurbila", muted: "itzalia", bright: "distiratsua" },
    hues: { red: "gorria", orange: "laranja", yellow: "horia", green: "berdea", teal: "turkesa", blue: "urdina", purple: "morea", pink: "arrosa", brown: "marroia", grey: "grisa", black: "beltza", white: "zuria", cream: "krema" },
  },

  next: {
    title: "Zer irakurri orain",
    note: "Zure Irakurri nahi apaletik aukeratuak, irakurri eta gustatu zaizunaren arabera.",
    series: (series, after) => `${series}: hurrengoa; #${num(after, after % 1 ? 1 : 0)}raino irakurri duzu`,
    author: (author, avg, count) => (count === 1 ? `${author}: zuk ${stars(avg)}` : `${author}: zuk batez beste ${stars(avg, 1)}`),
    genre: (genre, count, avg) => (avg ? `${genre}: batez beste ${stars(avg, 1)} ematen diozu` : `${genre}: genero honetako ${pl(count, "liburu")} irakurri dituzu`),
    loved: (avg) => `Goodreadseko irakurleek ${stars(avg, 2)} ematen diote`,
    waiting: (date) => `Zure zerrendan · gehituta: ${date}`,
  },

  taste: {
    lead: (first, changes) =>
      changes.length
        ? [`${first} urtetik hona: `, changes[0], changes[1] ? " eta " : "", changes[1] ?? "", "."]
        : [`${first} urtetik hona, zure gustua `, "oso egonkor", " mantendu da."],
    change: {
      pages: ["zure liburuak luzatu egin dira", "zure liburuak laburtu egin dira"],
      age: ["liburu zaharragoak aukeratu dituzu", "liburu berriagoak aukeratu dituzu"],
      translated: ["itzulpen gehiago irakurtzen dituzu", "itzulpen gutxiago irakurtzen dituzu"],
      women: ["emakume gehiago irakurtzen dituzu", "emakume gutxiago irakurtzen dituzu"],
      rating: ["izar gehiago ematen dituzu", "zorrotzagoa bihurtu zara"],
    },
    genres: "Zure generoak, urtez urte",
    genresNote: "Urte bakoitzeko liburuen proportzioa genero bakoitzean. Zenbat eta ilunagoa, orduan eta handiagoa.",
    genreTip: (genre, year, n, share) => `<b>${genre}</b> · ${year}<br>${pl(n, "liburu")} (${share})`,
    thenNow: "Lehen eta orain",
    thenNowNote: (then, now) => `${then} eta ${now} alderatuta. Marrak tarteko urte guztiak erakusten ditu.`,
    metric: { pages: "Batez besteko luzera", age: "Liburuen adina irakurri zenituenean", translated: "Itzulpenean irakurria", women: "Emakumeen liburuak", rating: "Zure batez besteko balorazioa" },
    pages: (n) => pl(Math.round(n), "orrialde"),
    age: (n) => `${num(Math.round(n))} urte`,
    yearTip: (year, value) => `<b>${year}</b><br>${value}`,
    rising: "Gorantz",
    fading: "Beherantz",
    shift: (delta) => `${delta > 0 ? "+" : "−"}${num(Math.round(Math.abs(delta) * 100))} puntu`,
    shiftNote: "Zure liburuen proportzioaren aldaketa, lehenetik orain arte.",
    range: (a, b) => (a === b ? String(a) : `${a}–${b}`),
    hint: "Ikusi nahi duzu nola aldatu den zure gustua urteetan zehar?",
    hintButton: "Ireki Urte guztiak",
  },

  blend: {
    headToHead: "Aurrez aurre",
    rows: { books: "Irakurritako liburuak", pages: "Irakurritako orrialdeak", avgPages: "Batez besteko luzera", avgRating: "Batez besteko balorazioa", fiveStars: "Bost izarreko liburuak", medianYear: "Argitalpen urte tipikoa" },
    buddy: "Irakurri elkarrekin",
    buddyNote: "Bion Irakurri nahi apaletan dago. Zergatik ez irakurri aldi berean?",
    theirFaves: (them) => `${them ? dat(them) : "Zure lagunari"} asko gustatu zitzaizkion, eta zure zerrendan daude`,
    myFaves: (them) => `Zuri asko gustatu zitzaizkizun, eta ${them ? gen(them) : "zure lagunaren"} zerrendan daude`,
    sharedAuthors: "Biok irakurri dituzuen egileak",
    authorLine: (me, a, them, b) => `${me ?? "Zu"} ${num(a)}, ${them ?? "zure laguna"} ${num(b)}`,
  },

  story: {
    open: "Ikusi istorio gisa",
    close: "Itxi istorioa",
    prev: "Aurreko txartela",
    next: "Hurrengo txartela",
    save: "Gorde txartel hau",
    saving: "Gordetzen…",
    shareAll: "Gorde txartel guztiak",
    savingAll: (i, n) => `Gordetzen ${num(i)}/${num(n)}…`,
    hint: "Ukitu edo irristatu jarraitzeko",
    books: () => "liburu",
    pages: () => "orrialde",
    hours: "irakurketa ordu",
    month: (month, n) => ["Zure hilabeterik irakurleena ", month, ` izan zen: ${pl(n, "liburu")}.`],
    favourites: (n) => (n ? `Zure ${pl(n, "bost izarreko liburu")}` : "Gehien gustatu zitzaizkizun liburuak"),
    genres: "Zure genero gogokoenak",
    variety: (word) => `Irakurle ${word} zara`,
    authors: (countries, women) => ["", pl(countries, "herrialde"), "tako egileak. Zure liburuen ", women, " emakumeenak dira."],
    languages: (n, translated) => ["", pl(n, "hizkuntza"), "tan irakurri duzu, eta ", translated, " itzulpenak ziren."],
    bingo: (filled, bingos) => [`24 laukitatik ${num(filled)}`, bingos ? `${num(bingos)} bingo` : "oraindik bingorik ez"],
    persona: "Aurten hau izan zara:",
    personaAll: "Irakurle gisa, hau zara:",
    outro: "Egin zurea hemen:",
    outroSub: "Igo zure Goodreads esportazioa eta jaso zure laburpena minutu batean.",
  },
};
