// The made-up reader behind the "See an example" recap. Book and author facts are real
// (publication years, authors' lives and countries, well-known prizes); the reader, their
// ratings, dates and reviews are invented. Run `npm run make-example` after editing.

const C = {
  uk: { name: "United Kingdom", iso: "826", alpha2: "GB" },
  us: { name: "United States", iso: "840", alpha2: "US" },
  fr: { name: "France", iso: "250", alpha2: "FR" },
  ru: { name: "Russia", iso: "643", alpha2: "RU" },
  es: { name: "Spain", iso: "724", alpha2: "ES" },
  cz: { name: "Czech Republic", iso: "203", alpha2: "CZ" },
  jp: { name: "Japan", iso: "392", alpha2: "JP" },
  ie: { name: "Ireland", iso: "372", alpha2: "IE" },
  ng: { name: "Nigeria", iso: "566", alpha2: "NG" },
  co: { name: "Colombia", iso: "170", alpha2: "CO" },
  mx: { name: "Mexico", iso: "484", alpha2: "MX" },
  it: { name: "Italy", iso: "380", alpha2: "IT" },
  pl: { name: "Poland", iso: "616", alpha2: "PL" },
  ca: { name: "Canada", iso: "124", alpha2: "CA" },
  in: { name: "India", iso: "356", alpha2: "IN" },
  de: { name: "Germany", iso: "276", alpha2: "DE" },
  ch: { name: "Switzerland", iso: "756", alpha2: "CH" },
  ir: { name: "Iran", iso: "364", alpha2: "IR" },
};

/** id: [name, gender, born, died, countries, languages] */
export const AUTHORS = {
  austen: ["Jane Austen", "female", 1775, 1817, [C.uk], ["English"]],
  shelley: ["Mary Shelley", "female", 1797, 1851, [C.uk], ["English"]],
  stoker: ["Bram Stoker", "male", 1847, 1912, [C.ie], ["English"]],
  dostoevsky: ["Fyodor Dostoevsky", "male", 1821, 1881, [C.ru], ["Russian"]],
  tolstoy: ["Leo Tolstoy", "male", 1828, 1910, [C.ru], ["Russian"]],
  flaubert: ["Gustave Flaubert", "male", 1821, 1880, [C.fr], ["French"]],
  hugo: ["Victor Hugo", "male", 1802, 1885, [C.fr], ["French"]],
  cervantes: ["Miguel de Cervantes", "male", 1547, 1616, [C.es], ["Spanish"]],
  kafka: ["Franz Kafka", "male", 1883, 1924, [C.cz], ["German"]],
  soseki: ["Natsume Sōseki", "male", 1867, 1916, [C.jp], ["Japanese"]],
  wilde: ["Oscar Wilde", "male", 1854, 1900, [C.ie], ["English"]],
  cbronte: ["Charlotte Brontë", "female", 1816, 1855, [C.uk], ["English"]],
  ebronte: ["Emily Brontë", "female", 1818, 1848, [C.uk], ["English"]],
  eliot: ["George Eliot", "female", 1819, 1880, [C.uk], ["English"]],
  dumas: ["Alexandre Dumas", "male", 1802, 1870, [C.fr], ["French"]],
  verne: ["Jules Verne", "male", 1828, 1905, [C.fr], ["French"]],
  wells: ["H.G. Wells", "male", 1866, 1946, [C.uk], ["English"]],
  alcott: ["Louisa May Alcott", "female", 1832, 1888, [C.us], ["English"]],
  chopin: ["Kate Chopin", "female", 1850, 1904, [C.us], ["English"]],
  melville: ["Herman Melville", "male", 1819, 1891, [C.us], ["English"]],
  fitzgerald: ["F. Scott Fitzgerald", "male", 1896, 1940, [C.us], ["English"]],
  woolf: ["Virginia Woolf", "female", 1882, 1941, [C.uk], ["English"]],
  wharton: ["Edith Wharton", "female", 1862, 1937, [C.us], ["English"]],
  hesse: ["Hermann Hesse", "male", 1877, 1962, [C.de, C.ch], ["German"]],
  tagore: ["Rabindranath Tagore", "male", 1861, 1941, [C.in], ["Bengali"]],
  achebe: ["Chinua Achebe", "male", 1930, 2013, [C.ng], ["English"]],
  garciamarquez: ["Gabriel García Márquez", "male", 1927, 2014, [C.co], ["Spanish"]],
  saintexupery: ["Antoine de Saint-Exupéry", "male", 1900, 1944, [C.fr], ["French"]],
  morrison: ["Toni Morrison", "female", 1931, 2019, [C.us], ["English"]],
  atwood: ["Margaret Atwood", "female", 1939, null, [C.ca], ["English"]],
  ishiguro: ["Kazuo Ishiguro", "male", 1954, null, [C.uk], ["English"]],
  murakami: ["Haruki Murakami", "male", 1949, null, [C.jp], ["Japanese"]],
  zafon: ["Carlos Ruiz Zafón", "male", 1964, 2020, [C.es], ["Spanish"]],
  eco: ["Umberto Eco", "male", 1932, 2016, [C.it], ["Italian"]],
  rulfo: ["Juan Rulfo", "male", 1917, 1986, [C.mx], ["Spanish"]],
  bulgakov: ["Mikhail Bulgakov", "male", 1891, 1940, [C.ru], ["Russian"]],
  lem: ["Stanisław Lem", "male", 1921, 2006, [C.pl], ["Polish"]],
  leguin: ["Ursula K. Le Guin", "female", 1929, 2018, [C.us], ["English"]],
  dumaurier: ["Daphne du Maurier", "female", 1907, 1989, [C.uk], ["English"]],
  satrapi: ["Marjane Satrapi", "female", 1969, null, [C.ir, C.fr], ["French"]],
  murata: ["Sayaka Murata", "female", 1979, null, [C.jp], ["Japanese"]],
};

const place = (name, country = null) => ({ name, country });
const won = (name, year, category = null) => ({ name, category, year, won: true });
const nominated = (name, year, category = null) => ({ name, category, year, won: false });

/*
  The example year. Fields: title, author id, first published, pages, language read in,
  original title (when translated), genres, settings, the reader's rating, Goodreads average,
  date finished, format, review, awards.
*/
export const YEAR = 2026;
export const READ = [
  ["Pride and Prejudice", "austen", 1813, 432, "English", null, ["Classics", "Romance", "Fiction", "Historical Fiction"], [place("England", "United Kingdom")], 5, 4.29, "2026/01/06", "Paperback", "Reread it for the third time and laughed at the same lines. Elizabeth and Darcy still argue better than anyone written since."],
  ["The Metamorphosis", "kafka", 1915, 72, "English", "Die Verwandlung", ["Classics", "Fiction", "Philosophy"], [place("Prague", "Czech Republic")], 4, 3.85, "2026/01/11", "Kindle Edition"],
  ["Kokoro", "soseki", 1914, 248, "English", "こころ", ["Classics", "Japanese Literature", "Fiction"], [place("Tokyo", "Japan")], 5, 4.07, "2026/01/24", "Paperback", "Quiet, sad and completely absorbing. The long letter at the end stayed with me for days."],
  ["Frankenstein", "shelley", 1818, 280, "English", null, ["Classics", "Horror", "Science Fiction", "Gothic"], [place("Geneva", "Switzerland"), place("Ingolstadt", "Germany")], 4, 3.88, "2026/02/02", "Paperback"],
  ["The Time Machine", "wells", 1895, 118, "English", null, ["Science Fiction", "Classics", "Fiction"], [place("London", "United Kingdom")], 3, 3.91, "2026/02/08", "Audible Audio"],
  ["Crime and Punishment", "dostoevsky", 1866, 545, "English", "Преступление и наказание", ["Classics", "Russian Literature", "Philosophy", "Fiction"], [place("Saint Petersburg", "Russia")], 5, 4.27, "2026/02/27", "Paperback", "Feverish from the first page. I read the last hundred pages in one night and then couldn't sleep anyway."],
  ["Mrs Dalloway", "woolf", 1925, 194, "English", null, ["Classics", "Fiction", "Literary Fiction"], [place("London", "United Kingdom")], 4, 3.79, "2026/03/07", "Paperback"],
  ["Madame Bovary", "flaubert", 1857, 329, "English", "Madame Bovary", ["Classics", "French Literature", "Fiction", "Romance"], [place("Normandy", "France")], 3, 3.71, "2026/03/19", "Kindle Edition", "Beautifully written and I disliked almost everyone in it, which I suspect is the point."],
  ["Things Fall Apart", "achebe", 1958, 209, "English", null, ["Classics", "African Literature", "Historical Fiction", "Fiction"], [place("Nigeria")], 5, 3.88, "2026/03/30", "Paperback"],
  ["Persepolis", "satrapi", 2000, 341, "English", "Persepolis", ["Graphic Novels", "Memoir", "Comics", "Nonfiction"], [place("Tehran", "Iran")], 5, 4.26, "2026/04/05", "Paperback"],
  ["Dracula", "stoker", 1897, 488, "English", null, ["Classics", "Horror", "Gothic", "Fiction"], [place("Transylvania", "Romania"), place("Whitby", "United Kingdom"), place("London", "United Kingdom")], 4, 4.03, "2026/04/18", "Audible Audio"],
  ["Cien años de soledad", "garciamarquez", 1967, 471, "Spanish", null, ["Magical Realism", "Classics", "Latin American Literature", "Fiction"], [place("Macondo")], 5, 4.11, "2026/05/03", "Paperback", "I finally read it in Spanish and it was worth every family tree I had to draw on the back of a receipt."],
  ["The Little Prince", "saintexupery", 1943, 96, "English", "Le Petit Prince", ["Classics", "Fantasy", "Childrens", "Fiction"], [place("Asteroid B-612")], 4, 4.32, "2026/05/05", "Hardcover"],
  ["Jane Eyre", "cbronte", 1847, 532, "English", null, ["Classics", "Romance", "Gothic", "Fiction"], [place("England", "United Kingdom")], 5, 4.15, "2026/05/21", "Paperback"],
  ["Siddhartha", "hesse", 1922, 152, "English", "Siddhartha", ["Classics", "Philosophy", "Spirituality", "Fiction"], [place("India")], 4, 4.02, "2026/06/01", "Kindle Edition"],
  ["The Great Gatsby", "fitzgerald", 1925, 180, "English", null, ["Classics", "Fiction", "Historical Fiction"], [place("New York", "United States")], 4, 3.93, "2026/06/06", "Paperback"],
  ["La sombra del viento", "zafon", 2001, 487, "Spanish", null, ["Mystery", "Historical Fiction", "Fiction", "Gothic"], [place("Barcelona", "Spain")], 5, 4.28, "2026/06/15", "Paperback", "A love letter to Barcelona and to secondhand bookshops. Melodramatic in the best way."],
  ["The Left Hand of Darkness", "leguin", 1969, 304, "English", null, ["Science Fiction", "Fantasy", "Classics", "Fiction"], [place("Gethen")], 5, 4.09, "2026/06/24", "Kindle Edition", [won("Hugo Award", 1970, "Best Novel"), won("Nebula Award", 1969, "Best Novel")]],
  ["Rebecca", "dumaurier", 1938, 410, "English", null, ["Gothic", "Mystery", "Classics", "Romance"], [place("Cornwall", "United Kingdom")], 4, 4.24, "2026/07/02", "Audible Audio"],
  ["The Count of Monte Cristo", "dumas", 1844, 1276, "English", "Le Comte de Monte-Cristo", ["Classics", "Adventure", "Historical Fiction", "Fiction"], [place("Marseille", "France"), place("Paris", "France"), place("Rome", "Italy")], 5, 4.31, "2026/07/26", "Kindle Edition", "Twelve hundred pages and I was sorry when it ended. The best revenge story there is."],
  ["Convenience Store Woman", "murata", 2016, 163, "English", "コンビニ人間", ["Japanese Literature", "Contemporary", "Fiction"], [place("Tokyo", "Japan")], 4, 3.73, "2026/07/29", "Paperback", [won("Akutagawa Prize", 2016)]],
  ["Solaris", "lem", 1961, 204, "English", "Solaris", ["Science Fiction", "Classics", "Fiction"], [place("Solaris")], 4, 3.97, "2026/08/04", "Paperback"],
  ["Pedro Páramo", "rulfo", 1955, 124, "Spanish", null, ["Magical Realism", "Latin American Literature", "Classics", "Fiction"], [place("Comala"), place("Mexico")], 4, 4.03, "2026/08/09", "Paperback"],
  ["Little Women", "alcott", 1868, 449, "English", null, ["Classics", "Historical Fiction", "Fiction"], [place("Concord, Massachusetts", "United States")], 3, 4.14, "2026/08/17", "Audible Audio"],
  ["The Master and Margarita", "bulgakov", 1967, 412, "English", "Мастер и Маргарита", ["Fantasy", "Classics", "Russian Literature", "Fiction"], [place("Moscow", "Russia")], 5, 4.31, "2026/08/30", "Paperback", "Chaotic, funny and strange. A talking cat with a gun is now one of my favourite characters ever."],
  ["Wuthering Heights", "ebronte", 1847, 464, "English", null, ["Classics", "Romance", "Gothic", "Fiction"], [place("Yorkshire", "United Kingdom")], 3, 3.89, "2026/09/08", "Paperback"],
  ["The Name of the Rose", "eco", 1980, 536, "English", "Il nome della rosa", ["Historical Fiction", "Mystery", "Classics", "Fiction"], [place("Italy")], 4, 4.15, "2026/09/22", "Paperback", [won("Premio Strega", 1981)]],
  ["Never Let Me Go", "ishiguro", 2005, 288, "English", null, ["Science Fiction", "Literary Fiction", "Fiction", "Dystopia"], [place("England", "United Kingdom")], 4, 3.85, "2026/09/29", "Kindle Edition", [nominated("Booker Prize", 2005)]],
  ["The Awakening", "chopin", 1899, 195, "English", null, ["Classics", "Feminism", "Fiction"], [place("New Orleans", "United States")], 4, 3.67, "2026/10/04", "Paperback"],
  ["Beloved", "morrison", 1987, 324, "English", null, ["Historical Fiction", "Classics", "Fiction"], [place("Ohio", "United States")], 5, 3.92, "2026/10/13", "Paperback", "Hard to read and impossible to put down. I'll be thinking about Sethe for a long time.", [won("Pulitzer Prize", 1988, "Fiction")]],
  ["The Handmaid's Tale", "atwood", 1985, 311, "English", null, ["Dystopia", "Science Fiction", "Fiction", "Classics"], [place("Gilead")], 4, 4.14, "2026/10/20", "Audible Audio", [won("Arthur C. Clarke Award", 1987)]],
  ["Middlemarch", "eliot", 1871, 880, "English", null, ["Classics", "Historical Fiction", "Fiction", "Romance"], [place("England", "United Kingdom")], 4, 4.01, "2026/10/31", "Kindle Edition"],
  ["The Picture of Dorian Gray", "wilde", 1890, 254, "English", null, ["Classics", "Gothic", "Fiction", "Horror"], [place("London", "United Kingdom")], 4, 4.12, "2026/11/04", "Paperback"],
  ["The Home and the World", "tagore", 1916, 203, "English", "ঘরে বাইরে", ["Classics", "Indian Literature", "Fiction"], [place("Bengal", "India")], 3, 3.88, "2026/11/09", "Kindle Edition"],
  ["Norwegian Wood", "murakami", 1987, 296, "English", "ノルウェイの森", ["Japanese Literature", "Romance", "Fiction", "Contemporary"], [place("Tokyo", "Japan")], 3, 4.02, "2026/11/15", "Paperback"],
  ["Les Misérables", "hugo", 1862, 1463, "English", "Les Misérables", ["Classics", "Historical Fiction", "French Literature", "Fiction"], [place("Paris", "France")], 5, 4.21, "2026/11/27", "Kindle Edition", "Took me most of the autumn. The sewer chapter nearly broke me, everything else was magnificent."],
];

/** Last year, for the comparisons: title, author, pages, rating, average, finished, format. */
export const LAST_YEAR = [
  ["The Hobbit", "J.R.R. Tolkien", 310, 5, 4.29, "2025/01/09", "Paperback"],
  ["Emma", "Jane Austen", 474, 4, 4.03, "2025/01/28", "Paperback"],
  ["Heart of Darkness", "Joseph Conrad", 96, 3, 3.43, "2025/02/03", "Kindle Edition"],
  ["The Stranger", "Albert Camus", 123, 4, 4.03, "2025/02/16", "Paperback"],
  ["Brave New World", "Aldous Huxley", 268, 4, 3.99, "2025/03/02", "Paperback"],
  ["Nineteen Eighty-Four", "George Orwell", 328, 5, 4.19, "2025/03/21", "Paperback"],
  ["The Trial", "Franz Kafka", 255, 3, 3.83, "2025/04/06", "Kindle Edition"],
  ["To Kill a Mockingbird", "Harper Lee", 324, 5, 4.26, "2025/04/27", "Paperback"],
  ["Fahrenheit 451", "Ray Bradbury", 194, 4, 3.97, "2025/05/10", "Audible Audio"],
  ["The Bell Jar", "Sylvia Plath", 244, 4, 4.03, "2025/05/31", "Paperback"],
  ["Great Expectations", "Charles Dickens", 505, 4, 3.79, "2025/06/22", "Paperback"],
  ["Of Mice and Men", "John Steinbeck", 107, 4, 3.89, "2025/06/29", "Paperback"],
  ["Dune", "Frank Herbert", 658, 5, 4.27, "2025/07/20", "Kindle Edition"],
  ["The Old Man and the Sea", "Ernest Hemingway", 127, 3, 3.79, "2025/07/26", "Paperback"],
  ["Ficciones", "Jorge Luis Borges", 174, 5, 4.47, "2025/08/12", "Paperback"],
  ["Blindness", "José Saramago", 326, 4, 4.13, "2025/08/31", "Paperback"],
  ["The Remains of the Day", "Kazuo Ishiguro", 258, 5, 4.14, "2025/09/14", "Kindle Edition"],
  ["Foundation", "Isaac Asimov", 255, 3, 4.18, "2025/10/05", "Audible Audio"],
  ["The Leopard", "Giuseppe Tomasi di Lampedusa", 330, 4, 4.07, "2025/10/26", "Paperback"],
  ["Rayuela", "Julio Cortázar", 600, 4, 4.14, "2025/11/23", "Paperback"],
  ["The Martian Chronicles", "Ray Bradbury", 222, 4, 4.13, "2025/12/14", "Paperback"],
  ["Kafka on the Shore", "Haruki Murakami", 505, 4, 3.97, "2025/12/30", "Kindle Edition"],
];

/** The to-read pile: title, author, pages, average, date added, genres. */
export const TO_READ = [
  ["War and Peace", "Leo Tolstoy", 1225, 4.15, "2019/03/14", ["Classics", "Historical Fiction", "Russian Literature"]],
  ["Ulysses", "James Joyce", 730, 3.73, "2020/06/16", ["Classics", "Fiction", "Literary Fiction"]],
  ["The Brothers Karamazov", "Fyodor Dostoevsky", 796, 4.36, "2021/01/30", ["Classics", "Russian Literature", "Philosophy"]],
  ["Swann's Way", "Marcel Proust", 468, 4.13, "2022/04/02", ["Classics", "French Literature", "Fiction"]],
  ["The Magic Mountain", "Thomas Mann", 706, 4.13, "2023/02/11", ["Classics", "Fiction", "Philosophy"]],
  ["2666", "Roberto Bolaño", 898, 4.20, "2024/05/19", ["Fiction", "Latin American Literature", "Mystery"]],
  ["The Tale of Genji", "Murasaki Shikibu", 1360, 3.71, "2024/09/08", ["Classics", "Japanese Literature", "Romance"]],
  ["Klara and the Sun", "Kazuo Ishiguro", 303, 3.92, "2026/03/02", ["Science Fiction", "Literary Fiction", "Fiction"]],
  ["The Dispossessed", "Ursula K. Le Guin", 387, 4.23, "2026/06/25", ["Science Fiction", "Classics", "Fiction"]],
  ["Earthlings", "Sayaka Murata", 247, 3.73, "2026/08/01", ["Japanese Literature", "Contemporary", "Fiction"]],
  ["The Heart of a Dog", "Mikhail Bulgakov", 123, 4.12, "2026/09/01", ["Classics", "Russian Literature", "Fantasy"]],
];

/** Started this year and given up on: title, author, pages, average, date added. */
export const DNF = [
  ["Gravity's Rainbow", "Thomas Pynchon", 776, 4.00, "2026/02/14"],
  ["The Sound and the Fury", "William Faulkner", 326, 3.87, "2026/09/12"],
];

export const CURRENTLY_READING = [["Bleak House", "Charles Dickens", 1017, 4.02, "2026/11/28"]];
