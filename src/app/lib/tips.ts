// Tooltip listing the books behind a bar: label, count, then up to `max` titles.
import type { Book } from "../../shared/types";
import { esc } from "./ui.svelte";
import { t } from "../i18n/index.svelte";

export function booksTip(label: string, books: Pick<Book, "title">[], max = 10): string {
  const shown = books.slice(0, max).map((b) => esc(b.title));
  const more = books.length - shown.length;
  return `<b>${esc(label)}</b><br>${t().common.books(books.length)}<br><span class="dim">${shown.join("<br>")}${more > 0 ? `<br>${t().common.andMore(more)}` : ""}</span>`;
}
