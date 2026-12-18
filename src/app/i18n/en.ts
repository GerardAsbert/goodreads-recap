// English. This file defines the shape every other language must follow.
import { num, pct, stars } from "./format";

const pl = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-24" -> "24 Nov", "2026-11" -> "November 2026" */
function date(iso: string | null | undefined, withYear = false): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (d) return `${d} ${monthsShort[m - 1]}${withYear ? ` ${y}` : ""}`;
  if (m) return `${months[m - 1]} ${y}`;
  return String(y);
}

export const en = {
  langName: "English",
  months,
  monthsShort,
  /** Monday first */
  weekdays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  date,
  /** Joins a short list: "a, b and c" */
  list: (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`),
  /** Goodreads genre names are English; other languages translate the common ones. */
  genreNames: {} as Record<string, string>,

  /** The "All years" recap. */
  all: {
    option: "All years",
    /** Hero title: [before, highlighted, after] */
    hero: (name: string | null): [string, string, string] => [name ? `${name}’s` : "Your", "reading life", ""],
    heroSub: (n: number) => `${pl(n, "book", "books")} read, shelved in the order they were finished. Taller and thicker spines are longer books.`,
    title: (name: string | null) => (name ? `${name}’s reading life` : "My reading life"),
    shareNote: "Anyone with this link can see this recap, including your reviews:",
    glanceLead: (books: number, pages: number, first: number | null) => ["You've finished ", pl(books, "book", "books"), " and turned ", pl(pages, "page", "pages"), first ? ` since ${first}.` : "."],
    years: "years with at least one book",
    yearsSub: (first: number, last: number) => `from ${first} to ${last}`,
    busiest: "books in your biggest year",
    busiestSub: (year: number, pages: number) => `${year}, with ${pl(pages, "page", "pages")}`,
    perYear: "Books finished each year",
    perYearTip: (year: number, n: number, pages: number) => `<b>${year}</b><br>${pl(n, "book", "books")}, ${pl(pages, "page", "pages")}`,
    undated: (n: number) => `${n === 1 ? "1 book has" : `${num(n)} books have`} no “date read”: ${n === 1 ? "it counts" : "they count"} in the totals but not in the charts by date.`,
    rhythmLead: (year: number, n: number) => ["Your biggest year was ", String(year), `, with ${pl(n, "book", "books")}.`],
    byMonth: "Books by month, all years together",
    ratingByYear: "Your average rating by year",
    ratingYearTip: (year: number, avg: number, n: number) => `<b>${year}</b><br>${stars(avg, 2)} average over ${pl(n, "book", "books")}`,
    toReadLead: (n: number) => ["", pl(n, "book", "books"), " are waiting on your Want to Read shelf."],
  },

  common: {
    andMore: (n: number) => `and ${num(n)} more`,
    books: (n: number) => pl(n, "book", "books"),
    pages: (n: number) => pl(n, "page", "pages"),
    authors: (n: number) => pl(n, "author", "authors"),
    finished: (when: string) => `finished ${when}`,
    days: (n: number) => pl(n, "day", "days"),
    language: "Language",
    year: "Year",
  },

  support: {
    title: "Enjoyed your recap?",
    text: "Your year in books is free, with no ads, made in my spare time. A coffee helps pay for hosting and keeps new chapters coming.",
    button: "Buy me a coffee",
    small: "Like it? You can buy me a coffee",
  },
  /** The suggestions box under "Enjoyed your recap?". */
  feedback: {
    title: "Missing a stat?",
    text: "Tell me what you'd like to see in your recap, or anything that could work better. It comes straight to me.",
    label: "Your suggestion",
    placeholder: "I'd love to see…",
    emailLabel: "Your email, if you'd like a reply (optional)",
    send: "Send suggestion",
    sending: "Sending…",
    sent: "Thanks! Your suggestion is on its way.",
    failed: "Your suggestion couldn't be sent. Try again in a minute.",
    limited: "Too many suggestions have been sent recently. Try again later.",
    privacy: "Only what you write here, your language and the year you're looking at are sent.",
  },
  /** What the browser keeps between visits, with a button to delete it. */
  savedData: {
    title: "Your data on this device",
    text: "To open your recap faster next time, this browser keeps the library from your export (books, shelves, dates, ratings and reviews) and the name you typed. It stays on this device and isn't sent anywhere. Your language choice is remembered too.",
    shared: "Links you share are stored separately for 400 days so they keep working; deleting here doesn't remove them. To have one removed, send a message with the box above.",
    button: "Delete my saved data",
    confirm: "Delete your library and name from this browser? Next time you'll need to add your export again.",
    yes: "Yes, delete it",
    cancel: "Cancel",
    done: "Deleted. Nothing from your export is saved on this device anymore. This recap stays open until you close or reload the page.",
  },
  app: {
    brand: "Your year in books",
    share: "Share",
    creatingLink: "Creating link…",
    linkCopied: "Link copied",
    shared: "Shared",
    makeOwn: "Make your own",
    shareNote: (year: number) => `Anyone with this link can see this recap, including your reviews from ${year}:`,
    shareError: "Couldn't create a link right now. Try again in a minute.",
    shareLimited: "Too many links have been created recently. Try again in a little while.",
    shareTooBig: "This recap is too big to share as a link. Try sharing a single year instead of “All years”.",
    /** Description shown when a shared link is previewed in a chat app. */
    previewDesc: (books: string, pages: string) => `${books} and ${pages}. See the full recap, or make your own from your Goodreads export.`,
    /** Hero title around the year: [before, after]. */
    hero: (name: string | null): [string, string] => [name ? `${name}’s` : "Your", ""],
    heroSub: (n: number) => `${pl(n, "book", "books")}, shelved in the order they were finished. Taller and thicker spines are longer books.`,
    noBooks: (year: number) => `No books have a “date read” in ${year}. Pick another year at the top.`,
    enrichFailed: "Book details (covers, genres, languages, settings, awards) couldn't be loaded from Goodreads, so a few chapters are thinner than usual. Reloading usually fixes it.",
    enrichPartial: "Some book details couldn't be loaded, so a few chapters are thinner than usual. Reloading usually fixes it.",
    busyNote: "Goodreads or Wikidata is busy right now, so some details are missing and a few chapters are thinner than usual. Wait a few minutes and try again.",
    busyRetry: "Try again",
    contents: "Contents",
    footer: "Built from a Goodreads library export, book pages on Goodreads, and author facts from Wikidata. Word and hour counts are estimates. Not affiliated with Goodreads.",
    titleMine: (name: string | null, year: number) => `${name ? `${name}’s` : "My"} ${year} in books`,
    titleShared: (name: string | null, year: number) => `${name ? `${name}’s` : "A"} ${year} in books`,
    buildFailed: "Something went wrong while building the recap. Try again in a minute.",
    sharedFailed: "This recap link doesn't exist or has expired.",
  },

  /** The home page's title and description in search results (and the browser tab). */
  seo: {
    title: "Goodreads Wrapped: Your Year in Books, Reading Stats & Recap",
    description: "Free Goodreads year in review: upload your library export and get your reading stats, top authors and genres, a reading bingo and story cards for Instagram. No sign-up.",
  },
  /** Questions at the bottom of the home page. */
  faq: {
    title: "Questions",
    items: [
      ["How do I export my Goodreads library?", "On the Goodreads website, open My Books, then Import and export in the left column, and click Export Library. After a minute a link appears below the button: download that file and drop it in above. The Goodreads app can’t export, but your phone’s browser can: pick “On a phone” above for the steps."],
      ["Is my reading data uploaded anywhere?", "No. Your export is read inside your browser. Only book IDs and author names are sent, to look up covers, genres and author details. If you share your recap, a copy is stored for 400 days so the link works."],
      ["Is it free? Do I need an account?", "It’s free, with no ads and no sign-up. All you need is your Goodreads export."],
      ["Why are some books missing from my year?", "A book counts for the year of its “Date read” on Goodreads. Books without one are left out of the yearly recap: add the date on Goodreads, export again, and they’ll show up."],
      ["Can I see other years, or all of them?", "Yes. The year menu at the top of your recap has every year you’ve read in, plus “All years” for your whole reading life and how your taste has changed."],
      ["How do I share my recap?", "Click Share for a link anyone can open, or Play it as a story to save cards sized for Instagram stories."],
    ] as [string, string][],
  },

  home: {
    title: "Your reading year, chapter by chapter.",
    intro: "Drop in your Goodreads export and get a dozen chapters on what you read: your pace, your ratings against everyone else's, where your authors come from, how old they were when they wrote, which languages you read in, and more.",
    step1: ["On Goodreads, open ", "Import and export", " (My Books → Tools, in the left column)."],
    step2: ["Click ", "Export Library", ". After a minute a link appears below the button: download that file."],
    step3: "Drop it here.",
    nameLabel: "Your name, for the title (optional)",
    namePlaceholder: "e.g. Andrea",
    dropTitle: "Book return",
    dropText: ["Drop ", " here, or click to choose it."],
    privacy: "Your file is read in your browser and isn't uploaded. Only book IDs and author names are sent to look up covers, genres and author details. If you share your recap, a copy of it is stored so the link works. Not affiliated with Goodreads.",
    openLast: "Open my last recap",
    useOther: "Use a different file",
    example: "See an example",
    exampleNote: "This is an example recap for a made-up reader.",
    /** Phone-friendly export steps (Goodreads only exports from its website). */
    guideLabel: "Where are you exporting from?",
    onPhone: "On a phone",
    onComputer: "On a computer",
    phoneStep1: "Open your Goodreads export page:",
    phoneOpen: "Open Goodreads export page",
    phoneTipApp: "If the Goodreads app opens instead, come back, hold the button and choose “Open in new tab”.",
    phoneTipDesktop: { ios: "If Goodreads shows its mobile page, tap aA in the address bar and choose “Request Desktop Website”.", android: "If Goodreads shows its mobile page, tap ⋮ and turn on “Desktop site”.", other: "If Goodreads shows its mobile page, switch your browser to the desktop site." },
    phoneStep2: ["Tap ", "Export Library", ". When a dated link appears under the button (it can take a minute), tap it to download the file."],
    phoneSave: { ios: "In Safari, tap Download. In Chrome, tap Save, then Save to Files.", android: "The file goes to your Downloads folder.", other: "" },
    phoneStep3: { ios: "Come back to this tab and tap the box below. Your file is in Files → Downloads.", android: "Come back to this tab and tap the box below. Your file is in Downloads.", other: "Come back to this tab and tap the box below to choose the file." },
    dropTextTouch: ["Tap to choose ", "."],
    sendTitle: "Easier on a computer?",
    sendButton: "Send this link to myself",
    sendCopied: "Link copied. Paste it into a note or chat you'll see on your computer.",
    sendText: "Make my reading recap from my Goodreads export",
    /** Shown inside apps like Instagram, whose built-in browser can't do the export. */
    inAppTitle: "Open this page in your browser",
    inAppText: (app: string | null) => `${app ? `You're in ${app}'s built-in browser.` : "You're in an app's built-in browser."} You aren't signed in to Goodreads here, and downloading your export usually doesn't work.`,
    inAppHow: "Tap the ⋯ or ⋮ menu (usually at the top right) and choose “Open in browser”.",
    inAppChrome: "Open in Chrome",
    inAppCopy: "Copy link",
    errors: {
      empty: "The file is empty.",
      notExport: "This doesn't look like a Goodreads library export. Use the file from My Books → Import and export → Export Library.",
      noBooks: "No books found in this file.",
      noYears: "Your export has no books with a “date read”, so there's no year to recap.",
      unreadable: "Couldn't read that file.",
    },
  },

  loading: {
    books: (done: number, total: number) => (total ? `Opening each book (${done} of ${total})` : "Opening each book"),
    authors: "Looking up the authors",
    writing: "Writing your recap",
    opening: "Opening the recap",
    note: "The first time takes a little longer; after that, books and authors are cached.",
  },

  chapter: {
    n: (n: number) => `Chapter ${n}`,
    save: "Save image",
    saving: "Saving…",
    saveLabel: (n: number) => `Save chapter ${n} as an image`,
    saveError: "Couldn't create the image. Try again after the page has fully loaded.",
  },

  titles: {
    glance: "The year at a glance",
    rhythm: "Your reading rhythm",
    critic: "You, the critic",
    books: "The books themselves",
    authors: "The people behind the books",
    languages: "Languages and translation",
    genres: "Genres, places and prizes",
    publishers: "The publishing houses",
    reviews: "In your own words",
    toRead: "The to-read pile",
    taste: "How your taste changed",
    bingo: "Reading bingo",
    awards: "Awards night",
    friends: "You and a friend",
  },

  shelf: {
    label: (n: number) => `${pl(n, "book", "books")}, in the order you finished them`,
    tip: (pages: number | null, rating: number | null, finished: string) =>
      `${pages ? `${pl(pages, "page", "pages")} · ` : ""}${rating ? `${stars(rating)} · ` : ""}finished ${finished}`,
  },

  glance: {
    lead: (books: number, pages: number, year: number) => [`You finished `, pl(books, "book", "books"), ` and turned `, pl(pages, "page", "pages"), ` in ${year}.`],
    words: "words, give or take",
    wordsSub: "at about 275 words a page",
    hours: "hours of reading",
    hoursSub: "at 250 words a minute",
    stack: "tall if you stacked the books",
    vsLast: (year: number) => `books compared with ${year}`,
    vsLastSub: (books: number, pages: number) => `${pl(books, "book", "books")} and ${pl(pages, "page", "pages")} that year`,
    missingPages: (n: number) => `${n === 1 ? "1 book has" : `${num(n)} books have`} no page count on Goodreads and ${n === 1 ? "isn't" : "aren't"} included in the page totals.`,
    things: {
      mug: ["a coffee mug", "of a coffee mug"],
      cat: ["a sleeping cat", "of a sleeping cat"],
      hydrant: ["a fire hydrant", "of a fire hydrant"],
      table: ["a kitchen table", "of a kitchen table"],
      guitar: ["a guitar", "of a guitar"],
      child: ["a ten-year-old", "of a ten-year-old"],
      adult: ["a grown adult", "of a grown adult"],
      doorway: ["a doorway", "of a doorway"],
      hoop: ["a basketball hoop", "of a basketball hoop"],
      giraffe: ["a giraffe", "of a giraffe"],
      house: ["a three-storey house", "of a three-storey house"],
    } as Record<string, [string, string]>,
    compare: (kind: "times" | "percent" | "about", ratio: number, thing: [string, string]) =>
      kind === "times" ? `${num(ratio, 1)} × ${thing[0]}` : kind === "percent" ? `${pct(ratio)} ${thing[1]}` : `about ${thing[0]}`,
  },

  rhythm: {
    leadMany: (max: number, months: number) => [`You finished up to ${pl(max, "book", "books")} in a month, in ${num(months)} different months`],
    leadTop: (names: string, n: number, several: boolean) => [several ? "Your busiest months were " : "Your busiest month was ", names, `, with ${pl(n, "book", "books")}${several ? " each" : ""}`],
    leadAvg: (days: number) => [", and a book took you ", pl(Math.round(days), "day", "days"), " on average"],
    leadNone: "No finish dates this year, so there's no rhythm to show yet.",
    perMonth: "Books finished each month",
    perMonthNote: "Hover a month to see its pages too.",
    monthTip: (month: string, n: number, pages: number) => `<b>${month}</b><br>${pl(n, "book", "books")}, ${pl(pages, "page", "pages")}`,
    timeline: "Every book, from first page to last",
    timelineNote: (mark: boolean) => `Each line is one book. Circles are books without a start date.${mark ? " The plum line marks your busiest day." : ""}`,
    calendar: "Every book, in the month you finished it",
    gap: "Longest break between two books",
    gapDays: (n: number) => pl(n, "day", "days"),
    gapText: (before: string, date: string, after: string) => [`After `, before, ` (${date}) until `, after, `.`],
    open: "Most books open at once",
    openText: (date: string, titles: string) => `On ${date}: ${titles}.`,
    fastest: "Fastest read",
    fastestNote: (ppd: number, days: number) => `${num(ppd)} pages a day, done in ${pl(days, "day", "days")}`,
    slowest: "Took its time",
    slowestNote: (days: number) => `${pl(days, "day", "days")} from start to finish`,
    pace: "Pace, first half vs second half",
    paceNote: (dir: "up" | "down" | "same") =>
      `pages a day. You ${dir === "up" ? "sped up" : dir === "down" ? "slowed down" : "kept a steady pace"} as the year went on.`,
    weekend: "Finished on a weekend",
    weekendNote: "of your books. Weekends are 29% of the week.",
    weekday: "Which day you finish books",
    seasons: "Reading by season",
    seasonNames: { winter: "Winter", spring: "Spring", summer: "Summer", autumn: "Autumn" } as Record<string, string>,
    mostly: (genre: string) => `mostly ${genre}`,
    seasonAvg: (r: number) => `${num(r, 1)}★ average`,
  },

  critic: {
    leadGap: (gap: number) => ["Your ratings sit ", `${num(Math.abs(gap), 2)} stars ${gap < 0 ? "below" : "above"}`, " the Goodreads crowd."],
    leadInLine: ["Your ratings sit ", "right in line with", " the Goodreads crowd."],
    leadRated: (n: number) => `You rated ${pl(n, "book", "books")} this year.`,
    leadNone: "You didn't rate any books this year.",
    avg: "your average rating",
    crowd: "Goodreads average for the same books",
    five: (n: number): string => (n === 1 ? "five-star book" : "five-star books"),
    unrated: "left unrated",
    howRated: "How you rated",
    vsCrowd: "You against the crowd",
    vsCrowdNote: "Each dot is a book. Above the line, you liked it more than Goodreads did.",
    axis: "Goodreads average",
    sameAsCrowd: "same as the crowd",
    likedMore: "You liked it more",
    likedLess: "You liked it less",
    agree: "Roughly agree",
    dotTip: (you: number, gr: number) => `You: ${stars(you)} · Goodreads: ${stars(gr, 2)}`,
    lovedIt: "You loved it, the crowd didn't",
    everyoneButYou: "Everyone loved it but you",
    youVs: (you: number, gr: number) => `You ${stars(you)}, Goodreads ${stars(gr, 2)}`,
    gem: "Hidden gem",
    gemNote: (r: number, n: number) => `${stars(r)} from you, only ${pl(n, "rating", "ratings")} on Goodreads`,
    byMonth: "Your average rating by month",
    monthTip: (month: string, avg: number, n: number) => `<b>${month}</b><br>${stars(avg, 2)} average over ${pl(n, "book", "books")}`,
    monthNone: (month: string) => `<b>${month}</b><br>No rated books`,
    lengthUp: "The longer the book, the more you liked it.",
    lengthDown: "Shorter books got your better ratings.",
    lengthNone: "Book length made no real difference to how you rated.",
  },

  books: {
    lead: (pages: number | null, age: number | null) =>
      pages && age != null
        ? ["Your average book had ", pl(Math.round(pages), "page", "pages"), " and was ", `${num(Math.round(age))} years old`, " when you read it."]
        : pages
          ? ["Your average book had ", pl(Math.round(pages), "page", "pages"), "."]
          : ["Here's what your books looked like."],
    length: "Length",
    lengths: { short: "Short", medium: "Medium", long: "Long", brick: "Brick" } as Record<string, string>,
    lengthDetail: { short: "under 200 pages", medium: "200–399", long: "400–599", brick: "600+" } as Record<string, string>,
    shortest: "Shortest",
    longest: "Longest",
    written: "When they were written",
    recent: (n: number, y1: number, y2: number) => `${num(n)} came out in ${y1} or ${y2}.`,
    decade: (d: number) => (d < 0 ? `${-d} BC` : `${d}s`),
    oldest: "Oldest",
    newest: "Newest",
    firstPublished: (y: number) => `first published in ${y}`,
    mainstream: "Mainstream or niche?",
    mainstreamNote: "How many people have rated each book on Goodreads.",
    stripNote: (median: number | null) => `Your typical book: ${median == null ? "–" : num(Math.round(median))} ratings. Left is niche, right is everywhere.`,
    stripTip: (n: number) => pl(n, "rating", "ratings"),
    format: "Format",
    formats: { print: "Print", ebook: "Ebook", audiobook: "Audiobook", other: "Other" } as Record<string, string>,
    seriesOr: "Series or standalone",
    inSeries: "Part of a series",
    standalone: "Standalone",
    series: "Series you read",
    seriesNote: (n: number, upTo: number | null) => `${num(n)} this year${upTo ? `, you've read up to book ${upTo}` : ""}`,
    rereads: "Rereads",
    readBefore: "read before",
  },

  authors: {
    lead: (count: number, newCount: number, history: boolean) => [
      "You read ",
      pl(count, "author", "authors"),
      history ? `, and ` : "",
      history ? `${num(newCount)}` : "",
      history ? ` of them ${newCount === 1 ? "was" : "were"} new to you.` : ".",
    ],
    wikiFailed: "Author details from Wikidata couldn't be loaded right now, so gender, nationality and age are missing. Reload the page to try again.",
    mostRead: (name: string) => `books by ${name}, your most read author`,
    loyal: "of your books came from authors you read more than once this year",
    aliveDead: "authors alive / no longer alive",
    gender: "Authors by gender",
    genderNote: "Counted per author, from Wikidata. Unknown means the author isn't on Wikidata or has no gender listed. Nothing is guessed from names.",
    genders: { female: "Women", male: "Men", "non-binary": "Non-binary", other: "Other", unknown: "Unknown" } as Record<string, string>,
    genderRating: (parts: string) => `Your average rating: ${parts}.`,
    genderRatingPart: (g: string, avg: number) => `${{ female: "women", male: "men", "non-binary": "non-binary authors" }[g] ?? g} ${stars(avg, 2)}`,
    countries: "Where your authors are from",
    countriesNote: "Country of citizenship on Wikidata. Hover a country to see who.",
    notOnMap: (list: string) => `Not on the map: ${list}.`,
    age: "How old the author was when they wrote the book",
    ageNote: "Author's age in the year the book was first published. Books published after the author's death are left out.",
    ageShort: (lo: number) => (lo === 0 ? "under 30" : lo >= 70 ? "70+" : `${lo}s`),
    ageLong: (lo: number) => (lo === 0 ? "Under 30" : lo >= 70 ? "70 and over" : `In their ${lo}s`),
    ageInline: (lo: number) => (lo === 0 ? "under 30" : lo >= 70 ? "aged 70 and over" : `in their ${lo}s`),
    ageTip: (lo: number, n: number, avg: number | null) =>
      `<b>${lo === 0 ? "Written under 30" : lo >= 70 ? "Written at 70 or older" : `Written in their ${lo}s`}</b><br>${pl(n, "book", "books")}${avg != null ? `<br>you rated them ${stars(avg, 2)} on average` : ""}`,
    ageRating: "Your average rating by the author's age",
    rated: (n: number) => `${num(n)} rated`,
    favouriteAge: (label: string) => ["You rated books by authors ", label, " highest."],
    ageUp: "The older the author was when they wrote it, the more you tended to like it.",
    ageDown: "You tended to like books written by younger authors more.",
    ageNone: "The author's age didn't really change how much you liked a book.",
    avgAge: (n: number) => ["On average, your authors were ", num(Math.round(n)), " when their book came out."],
    youngest: "Youngest author",
    oldest: "Oldest author",
    wasAge: (name: string, age: number) => `${name} was ${age}`,
    topAuthors: "Most read authors",
    found: (k: number, n: number) => `Found ${num(k)} of ${pl(n, "author", "authors")} on Wikidata.`,
  },

  languages: {
    lead: (n: number, share: number | null) =>
      share != null
        ? ["You read in ", pl(n, "language", "languages"), ", and ", pct(share), " of your books were translations."]
        : ["You read in ", pl(n, "language", "languages"), "."],
    leadNone: "The language of each edition couldn't be loaded from Goodreads this time.",
    readIn: "The language you read in",
    readInNote: "The language of the edition on your shelf.",
    originalOr: "Original or translated",
    originalOrNote: "Estimated by comparing your edition's language with the languages the author writes in (Wikidata).",
    original: "Read in the original",
    translated: "Translated",
    flows: "Where your translations came from",
    originals: "Original languages of everything you read",
  },

  genres: {
    lead: (top1: string, top2: string | null, word: string, score: number | null) => [
      "Your year leaned ",
      top1,
      top2 ? `, then ${top2}. ` : ". ",
      `A ${word} reader`,
      score != null ? `, scoring ` : "",
      score != null ? `${score}/100` : "",
      score != null ? " for variety." : ".",
    ],
    leadNone: "Genres couldn't be loaded from Goodreads this time.",
    variety: (score: number): string => (score >= 75 ? "very eclectic" : score >= 50 ? "quite varied" : score >= 30 ? "fairly focused" : "very focused"),
    top: "Top genres",
    topNote: "Each book counts once for each of its top three Goodreads genres.",
    byRating: "Your average rating by genre",
    byMonth: "Genres through the year",
    heatTip: (genre: string, month: string, n: number) => `<b>${genre}</b> · ${month}<br>${pl(n, "book", "books")}`,
    places: "Where the stories took you",
    placesNote: "Settings listed on Goodreads for your books. The ones in purple aren't in any real country, usually because they're invented.",
    placeTip: (name: string, n: number, books: string[], more: number) =>
      `<b>${name}</b><br>${pl(n, "book", "books")}<br><span class="dim">${books.join("<br>")}${more ? `<br>and ${num(more)} more` : ""}</span>`,
    awards: "Award-winning reads",
    awardsNote: (won: number, all: number) => `${num(won)} of your books won at least one prize; ${num(all)} were winners or nominees.`,
    award: (won: boolean, name: string, category: string | null, year: number | null, more: number) =>
      `${won ? "Won" : "Nominated for"} the ${name}${category ? `, ${category}` : ""}${year ? ` (${year})` : ""}${more ? ` and ${num(more)} more` : ""}`,
  },

  /** Publishing houses, from the Publisher column of the export. */
  publishers: {
    lead: (name: string, n: number) => ["Your publishing house of the year: ", name, `, with ${pl(n, "book", "books")}.`],
    leadAll: (name: string, n: number) => ["Your most-read publishing house: ", name, `, with ${pl(n, "book", "books")}.`],
    leadSpread: (b: number, h: number) => ["Your ", pl(b, "book", "books"), " came from ", pl(h, "publishing house", "different publishing houses"), "."],
    houses: "publishing houses",
    singles: "of them for a single book",
    indie: "of your books from independent presses",
    top: "Your top publishing houses",
    topNote: "The publisher of the edition on your shelf, with the different ways Goodreads spells a house merged into one. Hover over a house to see its books.",
    independent: "Independent",
    split: "Big groups or independent presses",
    splitNote: "Imprints count under the company that owns them today. Independent means not part of a big publishing group.",
    parts: { big: "Big groups", indie: "Independent presses", self: "Self-published", unknown: "No publisher listed" },
    groups: (list: string) => `From the big groups: ${list}.`,
    best: "Your best-rated house",
    bestNote: (avg: number, n: number) => `${stars(avg, 2)} on average, across ${pl(n, "rated book", "rated books")}`,
    newHouses: "New to you this year",
    newNote: (n: number) => `${pl(n, "house", "houses")} you hadn’t read before this year.`,
  },

  reviews: {
    lead: (n: number, words: number) => ["You reviewed ", pl(n, "book", "books"), " and wrote ", pl(words, "word", "words"), " about them."],
    leadNone: "No reviews this year. The books will forgive you.",
    share: "of your books got a review",
    avgWords: "words in an average review",
    longestWords: "words in your longest review",
    words: "Words you kept coming back to",
    wordsNote: "Words that appear in more than one review, bigger means more reviews.",
    longest: "Your longest review",
    on: (title: string, rating: number | null) => [`On `, title, `, ${rating ? stars(rating) : "unrated"}`],
    moreWhenLow: (low: number, high: number) => `You write more when you're disappointed: ${num(low)} words for low-rated books, ${num(high)} for the ones you loved.`,
    moreWhenHigh: (high: number, low: number) => `You write more about books you love: ${num(high)} words for 4★ and up, ${num(low)} for the rest.`,
    same: "You write about the same amount whether you loved a book or not.",
  },

  toRead: {
    grew: (net: number, added: number, read: number) => ["Your Want to Read shelf ", `grew by ${num(net)}`, `: you added ${pl(added, "book", "books")} and finished ${num(read)}.`],
    shrank: (read: number, added: number) => ["You ", "shrank your Want to Read pile", `: ${pl(read, "book", "books")} read${added ? `, only ${num(added)} added` : " and none added"}.`],
    even: (n: number) => ["You added exactly as many books as you read: ", num(n), "."],
    fallback: "Here's how long books waited for you.",
    added: (year: number) => `books added to Want to Read in ${year}`,
    waiting: "still waiting on the shelf",
    patient: "books you read more than a month after shelving them",
    wait: "Worth the wait",
    waitNote: "The time between adding a book to Goodreads and finishing it.",
    addedOn: (date: string) => `added ${date}`,
    waited: (days: number) =>
      `waited ${days >= 730 ? `${Math.floor(days / 365)} years` : days >= 365 ? "over a year" : days >= 60 ? `${Math.round(days / 30)} months` : pl(days, "day", "days")}`,
    nudge: "The one that's been waiting longest",
    nudgeSince: (date: string) => `on your Want to Read shelf since ${date}`,
    nudgeText: "It has been very patient with you. Maybe it's time to finally pick it up?",
    stillWaiting: (days: number) =>
      `waiting ${days >= 730 ? `${Math.floor(days / 365)} years` : days >= 365 ? "over a year" : days >= 60 ? `${Math.round(days / 30)} months` : pl(days, "day", "days")}`,
    dnf: "Did not finish",
    dnfNote: "Life's too short.",
    favourites: (name: string) => `Added to “${name}”`,
    favouritesNote: "Books from this year that made it onto your favourites shelf.",
  },

  awards: {
    lead: (name: string) => ["This year, you were ", name, "."],
    withABit: "With a bit of:",
    honours: "The year's honours",
    personas: {
      timeTraveller: ["The Time Traveller", "Your books were, on average, decades older than you."],
      polyglot: ["The Polyglot", "You read across languages like it was nothing."],
      harshCritic: ["The Harsh Critic", "You rate well below the crowd. Books have to earn it."],
      generousHeart: ["The Generous Heart", "You rate above the crowd. You find the good in books."],
      brickLifter: ["The Brick Lifter", "Long books don't scare you."],
      seriesDevotee: ["The Series Devotee", "Once you start a saga, you keep going."],
      explorer: ["The Explorer", "Many genres, many countries, never the same trip twice."],
      indieScout: ["The Indie Scout", "You read what most people haven't found yet."],
      speedReader: ["The Speed Reader", "You get through books in a couple of days."],
      marathoner: ["The Marathoner", "A huge year of reading."],
      loyalFan: ["The Loyal Fan", "When you like an author, you read everything."],
      steadyReader: ["The Steady Reader", "A balanced, curious year of reading."],
    } as Record<string, [string, string]>,
    /** Trait chip: the persona name without its article. */
    trait: (name: string) => name.replace(/^The /, ""),
    superlatives: {
      marathon: ["The Marathon", "Longest book"],
      sprint: ["The Sprint", "Fastest read"],
      crowdPleaser: ["The Crowd-Pleaser", "Highest Goodreads average"],
      underdog: ["The Underdog", "Fewest ratings on Goodreads"],
      fossil: ["The Fossil", "Oldest book"],
      plotTwist: ["The Plot Twist", "You liked it way more than everyone"],
      firstFive: ["First Five Stars", "Your first five-star read of the year"],
      loyalHouse: ["Loyal Subscriber", "The most books from one publishing house"],
    } as Record<string, [string, string]>,
    note: (id: string, value: number | string | null, extra?: number) => {
      const v = typeof value === "number" ? value : 0;
      switch (id) {
        case "marathon": return pl(v, "page", "pages");
        case "sprint": return `${num(v)} pages a day`;
        case "crowdPleaser": return `${num(v, 2)} average`;
        case "underdog": return pl(v, "rating", "ratings");
        case "fossil": return `from ${value}`;
        case "plotTwist": return `${stars(v)} vs ${stars(extra ?? 0, 2)}`;
        case "firstFive": return `finished ${date(String(value ?? ""))}`;
        case "loyalHouse": return `${pl(extra ?? 0, "book", "books")} from ${value}`;
        default: return "";
      }
    },
    thisYear: (year: number, n: number) => [`At this pace, you'll finish ${year} with about `, pl(n, "book", "books"), "."],
    nextYear: (year: number, n: number, pages: number) => [`A guess for ${year}: about `, pl(n, "book", "books"), ` and ${pl(pages, "page", "pages")}.`],
  },

  friends: {
    lead: (me: string | null, them: string | null, score: number, verdict: string) => [`${me ?? "You"} and ${them ?? "your friend"}: `, `${num(score)}% compatible`, `. ${verdict}.`],
    intro: "Compare your shelf with a friend's: books in common, how much you agree, and what to read next.",
    you: "You",
    yourFriend: "Your friend",
    linkLabel: "Their recap link",
    compare: "Compare",
    opening: "Opening…",
    fileLabel: "Or their Goodreads export",
    fileButton: "Choose their CSV file",
    badLink: "Paste the link to your friend's recap, like …/r/abc123xyz9",
    openFailed: "Couldn't open that recap.",
    fileFailed: "Couldn't read that file.",
    verdicts: ["Opposite ends of the library", "Different shelves", "Some common ground", "Very compatible", "Reading soulmates"],
    common: (shared: number, me: string | null, mine: number, them: string | null, theirs: number) =>
      [pl(shared, "book", "books"), ` in common. ${me ? `${me} has` : "You have"} read ${num(mine)}, ${them ?? "your friend"} ${num(theirs)}.`],
    agreement: (n: number, diff: number) => [`On the ${num(n)} you both rated, you're `, `${num(diff, 2)} stars`, " apart on average."],
    both: "Books you've both read",
    fight: "Your biggest disagreement",
    fightLine: (me: string | null, r1: number, them: string | null, r2: number) => `${me ?? "You"} ${stars(r1)}, ${them ?? "your friend"} ${stars(r2)}`,
    forMe: (them: string | null) => `${them ?? "Your friend"} recommends to you`,
    forThem: (them: string | null) => `You recommend to ${them ?? "your friend"}`,
    theirPicks: "Their 4★ and 5★ books you haven't read.",
    yourPicks: "Your 4★ and 5★ books they haven't read.",
    gaveMine: (me: string | null, r: number) => `${me ?? "You"} gave it ${stars(r)}`,
    gaveTheirs: (them: string | null, r: number) => `${them ?? "Your friend"} gave it ${stars(r)}`,
    ringLabel: (score: number) => `${num(score)}%`,
  },

  bingo: {
    lead: (filled: number, bingos: number, blackout: boolean) =>
      blackout
        ? ["Blackout: ", "every single square", " filled in."]
        : bingos
          ? ["You filled ", `${num(filled)} of 24 squares`, " and got ", bingos === 1 ? "a bingo" : `${num(bingos)} bingos`, "."]
          : ["You filled ", `${num(filled)} of 24 squares`, ". No bingo yet."],
    note: "The card fills itself in from the books you finished. Hover over a square to see which books count.",
    inLine: "Part of a bingo",
    notYet: "No book yet",
    free: ["Free square", "You read. That counts."],
    squares: {
      long: ["500+ pages", "A book over 500 pages"],
      short: ["Under 150 pages", "A book under 150 pages"],
      old: ["Pre-1900", "First published before 1900"],
      fresh: ["Brand new", "Read the year it came out, or the year after"],
      translated: ["Translated", "Read in translation"],
      unknownLang: ["New language", "Originally written in a language you didn't read in"],
      woman: ["By a woman", "Written by a woman"],
      youngAuthor: ["Young author", "The author was under 30 when it came out"],
      indie: ["Indie press", "Published by an independent house"],
      seriesLater: ["Deep in a series", "Book 3 or later in a series"],
      award: ["Prize winner", "Won a literary award"],
      hidden: ["Hidden gem", "Fewer than 1,000 ratings on Goodreads"],
      everyone: ["Everyone's read it", "More than 500,000 ratings on Goodreads"],
      invented: ["Invented world", "Set somewhere that doesn't exist"],
      fiveStars: ["Five stars", "A book you gave 5 stars"],
      lowStars: ["Not for you", "A book you gave 2 stars or fewer"],
      oneDay: ["In one day", "Started and finished on the same day"],
      slow: ["Slow burn", "Took you more than a month"],
      waited: ["At last", "Waited more than a year on your shelf"],
      reread: ["Re-read", "A book you'd read before"],
      audio: ["Audiobook", "Listened to as an audiobook"],
      nonfiction: ["Non-fiction", "History, science, memoir or essays"],
      graphic: ["Graphic novel", "A comic, manga or graphic novel"],
      review: ["Reviewed", "You wrote a review of 20 words or more"],
    },
  },

  palette: {
    title: "Your year in colour",
    note: "The main colour of each cover, in the order you finished the books.",
    loading: "Reading the colours of your covers…",
    mostly: (name: string) => ["Your year was mostly ", name, "."],
    swatchTip: (name: string, share: string) => `<b>${name}</b><br>${share} of the colour on your covers`,
    noCovers: (n: number) => `${n === 1 ? "1 book has" : `${num(n)} books have`} no cover on Goodreads.`,
  },

  colours: {
    name: (tone: string | null, hue: string) => (tone ? `${tone} ${hue}` : hue),
    tones: { dark: "dark", deep: "deep", light: "light", pale: "pale", muted: "muted", bright: "bright" },
    hues: { red: "red", orange: "orange", yellow: "yellow", green: "green", teal: "teal", blue: "blue", purple: "purple", pink: "pink", brown: "brown", grey: "grey", black: "black", white: "white", cream: "cream" },
  },

  next: {
    title: "What to read next",
    note: "Picked from your Want to Read shelf, based on what you've read and loved.",
    series: (series: string, after: number) => `Next in ${series}: you've read up to #${num(after, after % 1 ? 1 : 0)}`,
    author: (author: string, avg: number, count: number) => (count === 1 ? `You gave ${author} ${stars(avg)}` : `You gave ${author} ${stars(avg, 1)} on average`),
    genre: (genre: string, count: number, avg: number | null) => (avg ? `${genre}, which you rate ${stars(avg, 1)} on average` : `${genre}, like ${pl(count, "book", "books")} you read`),
    loved: (avg: number) => `Readers on Goodreads give it ${stars(avg, 2)}`,
    waiting: (date: string) => `On your list since ${date}`,
  },

  taste: {
    lead: (first: number, changes: string[]) =>
      changes.length ? [`Since ${first}, `, changes[0], changes[1] ? " and " : "", changes[1] ?? "", "."] : [`Since ${first}, your taste has stayed `, "remarkably steady", "."],
    change: {
      pages: ["your books got longer", "your books got shorter"],
      age: ["you reached for older books", "you reached for newer books"],
      translated: ["you read more in translation", "you read less in translation"],
      women: ["you read more women", "you read fewer women"],
      rating: ["you got more generous with stars", "you became a tougher critic"],
    },
    genres: "Your genres, year by year",
    genresNote: "The share of each year's books in each genre. Darker means a bigger share.",
    genreTip: (genre: string, year: number, n: number, share: string) => `<b>${genre}</b> · ${year}<br>${pl(n, "book", "books")} (${share})`,
    thenNow: "Then and now",
    thenNowNote: (then: string, now: string) => `${then} compared with ${now}. The line shows every year in between.`,
    metric: { pages: "Average length", age: "Age of the books when you read them", translated: "Read in translation", women: "Books by women", rating: "Your average rating" },
    pages: (n: number) => pl(Math.round(n), "page", "pages"),
    age: (n: number) => `${num(Math.round(n))} years old`,
    yearTip: (year: number, value: string) => `<b>${year}</b><br>${value}`,
    rising: "On the rise",
    fading: "Fading out",
    shift: (delta: number) => `${delta > 0 ? "+" : "−"}${num(Math.round(Math.abs(delta) * 100))} pts`,
    shiftNote: "Change in the share of your books, then compared with now.",
    range: (a: number, b: number) => (a === b ? String(a) : `${a}–${b}`),
    hint: "Want to see how your taste has changed over the years?",
    hintButton: "Open All years",
  },

  blend: {
    headToHead: "Head to head",
    rows: { books: "Books read", pages: "Pages read", avgPages: "Average length", avgRating: "Average rating given", fiveStars: "Five-star books", medianYear: "Typical publication year" },
    buddy: "Read it together",
    buddyNote: "It's on both of your Want to Read shelves. Time for a buddy read?",
    theirFaves: (them: string | null) => `${them ?? "Your friend"} loved these, and they're on your list`,
    myFaves: (them: string | null) => `You loved these, and they're on ${them ? `${them}'s` : "your friend's"} list`,
    sharedAuthors: "Authors you both read",
    authorLine: (me: string | null, a: number, them: string | null, b: number) => `${me ?? "You"} ${num(a)}, ${them ?? "your friend"} ${num(b)}`,
  },

  story: {
    open: "Play it as a story",
    close: "Close the story",
    prev: "Previous card",
    next: "Next card",
    save: "Save this card",
    saving: "Saving…",
    shareAll: "Save all cards",
    savingAll: (i: number, n: number) => `Saving ${num(i)} of ${num(n)}…`,
    hint: "Tap or swipe to continue",
    books: (n: number): string => (n === 1 ? "book" : "books"),
    pages: (n: number): string => (n === 1 ? "page" : "pages"),
    hours: "hours of reading",
    month: (month: string, n: number) => ["Your busiest month was ", month, `, with ${pl(n, "book", "books")}.`],
    favourites: (n: number) => (n ? (n === 1 ? "Your five-star book" : `Your ${num(n)} five-star books`) : "Your highest-rated books"),
    genres: "Your top genres",
    variety: (word: string) => `A ${word} reader`,
    authors: (countries: number, women: string) => ["Authors from ", pl(countries, "country", "countries"), ", and ", women, " of your books by women."],
    languages: (n: number, translated: string) => ["You read in ", pl(n, "language", "languages"), ", and ", translated, " of it was translated."],
    /** The places card: countries the stories are set in, then invented places. */
    places: (n: number) => ["Your books took you to ", pl(n, "country", "countries"), ""],
    invented: (n: number): string => (n === 1 ? "…and to a place that doesn’t exist:" : `…and to ${num(n)} places that don’t exist:`),
    /** The time machine card: years between the oldest book and the newest. */
    span: (years: number) => ["Your books were written across ", pl(years, "year", "years"), ""],
    /** The publishing house card. */
    house: "Your publishing house of the year",
    houseAll: "Your most-read publishing house",
    indieLine: (share: string) => [share, " of your books came from independent presses"],
    bingo: (filled: number, bingos: number) => [`${num(filled)} of 24 squares`, bingos ? (bingos === 1 ? "1 bingo" : `${num(bingos)} bingos`) : "no bingo yet"],
    persona: "This year, you were",
    personaAll: "As a reader, you are",
    outro: "Make your own at",
    outroSub: "Upload your Goodreads export and get your recap in a minute.",
  },
};

export type Dict = typeof en;
