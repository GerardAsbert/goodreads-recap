// Month and weekday names and short dates from the browser's own locale data,
// for languages that don't write them out by hand.
const at = (m: number, d = 15) => new Date(Date.UTC(2026, m, d));

export function calendar(locale: string, opts: { capitalise?: boolean } = {}) {
  const cap = (s: string) => (opts.capitalise ? s.charAt(0).toLocaleUpperCase(locale) + s.slice(1) : s);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...o });
  const long = f({ month: "long" }), short = f({ month: "short" });
  const months = Array.from({ length: 12 }, (_, i) => cap(long.format(at(i))));
  const monthsShort = Array.from({ length: 12 }, (_, i) => cap(short.format(at(i)).replace(/\.$/, "")));
  // 2026-06-01 was a Monday.
  const wd = f({ weekday: "long" }), wds = f({ weekday: "short" });
  const weekdays = Array.from({ length: 7 }, (_, i) => cap(wd.format(new Date(Date.UTC(2026, 5, 1 + i)))));
  const weekdaysShort = Array.from({ length: 7 }, (_, i) => cap(wds.format(new Date(Date.UTC(2026, 5, 1 + i))).replace(/\.$/, "")));
  const dayMonth = f({ day: "numeric", month: "short" }), dayMonthYear = f({ day: "numeric", month: "short", year: "numeric" });
  const monthYear = f({ month: "long", year: "numeric" });
  /** "2026-11-24" -> "24 nov." (with the year if asked), "2026-11" -> "novembre 2026". */
  function date(iso: string | null | undefined, withYear = false): string {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    if (d) return (withYear ? dayMonthYear : dayMonth).format(new Date(Date.UTC(y, m - 1, d)));
    if (m) return monthYear.format(new Date(Date.UTC(y, m - 1, 1)));
    return String(y);
  }
  return { months, monthsShort, weekdays, weekdaysShort, date };
}

/** A plural picker for languages with more than two forms (Polish, Arabic...). */
export function plurals(locale: string) {
  const rules = new Intl.PluralRules(locale);
  return <T extends Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }>(n: number, forms: T) => forms[rules.select(n)] ?? forms.other;
}
