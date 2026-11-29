// What kind of device and browser the page is open in, for the phone-friendly home page.

export type Platform = "ios" | "android" | "other";

const ua = () => (typeof navigator === "undefined" ? "" : navigator.userAgent);

export function platform(): Platform {
  const u = ua();
  if (/iPhone|iPad|iPod/.test(u)) return "ios";
  // iPadOS reports itself as a Mac; touch support gives it away.
  if (/Macintosh/.test(u) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1) return "ios";
  if (/Android/.test(u)) return "android";
  return "other";
}

/** A phone or tablet: touch is the main input. */
export function isTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return platform() !== "other" || window.matchMedia?.("(pointer: coarse)").matches === true;
}

/*
  Apps that open links in their own browser. There, people aren't signed in to Goodreads and
  downloads often fail, so the export can't be done. Each app marks its user agent.
*/
const IN_APP: [RegExp, string][] = [
  [/Instagram/i, "Instagram"],
  [/\bBarcelona\b/, "Threads"], // Threads' in-app browser is codenamed Barcelona
  [/FBAN\/Messenger|MessengerForiOS|\bOrca-Android\b/i, "Messenger"],
  [/FBAN|FBAV|FB_IAB|FB4A/i, "Facebook"],
  [/musical_ly|TikTok|BytedanceWebview|\bTrill\b/i, "TikTok"],
  [/Snapchat/i, "Snapchat"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Pinterest/i, "Pinterest"],
  [/\bLine\//, "LINE"],
];

/** The app whose built-in browser this is, or null in a normal browser. */
export function inAppBrowser(): string | null {
  const u = ua();
  for (const [re, name] of IN_APP) if (re.test(u)) return name;
  return null;
}

/** On Android, a link that asks the system to open this page in Chrome. */
export function chromeIntent(url: string): string {
  const u = new URL(url);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}
