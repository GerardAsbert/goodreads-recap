// Parser for a Goodreads profile page (https://www.goodreads.com/user/show/<id>).
// Only used for the name, avatar and the reading challenge widget.

import type { Profile } from "../shared/types";
import { decodeEntities } from "./parse";

export function parseProfilePage(html: string, id: string, year: number): Profile {
  const meta = (prop: string) => {
    const m = html.match(new RegExp(`<meta[^>]*property="og:${prop}"[^>]*content="([^"]*)"`));
    return m ? decodeEntities(m[1]) : null;
  };
  const title = meta("title");
  const name = title ? title.replace(/\s*\(.*$/, "").replace(/\s*\|\s*Goodreads.*$/i, "").trim() || null : null;
  const avatar = meta("image");

  const plain = decodeEntities(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  let challenge: Profile["challenge"] = null;
  const at = plain.search(new RegExp(`${year} Reading Challenge`, "i"));
  if (at >= 0) {
    const near = plain.slice(at, at + 800);
    const m =
      near.match(/has (?:read|completed) (\d[\d,]*) (?:books? )?(?:toward|towards|out of|of) (?:(?:his|her|their) goal of )?(\d[\d,]*)/i) ??
      near.match(/(\d[\d,]*)\s*(?:\/|of)\s*(\d[\d,]*)\s*books/i);
    if (m) challenge = { year, read: Number(m[1].replace(/,/g, "")), goal: Number(m[2].replace(/,/g, "")) };
  }
  return { id, name, avatar: avatar && !/nophoto/.test(avatar) ? avatar : null, challenge };
}
