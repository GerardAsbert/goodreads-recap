// Build-time entry (scripts/prerender.mjs): renders the home page to plain HTML in each language,
// so search engines and slow connections see the real page before any JavaScript runs.
import { render } from "svelte/server";
import Home from "./app/Home.svelte";
import { t, useLangForRender } from "./app/i18n/index.svelte";
import { LANGS, RTL, homePath, type Lang } from "./app/i18n/state";

export { LANGS, homePath };

export async function renderHome(lang: Lang) {
  await useLangForRender(lang);
  const { body } = render(Home, { props: { prerender: true } });
  return {
    html: body,
    title: t().seo.title,
    description: t().seo.description,
    brand: t().app.brand,
    rtl: RTL.has(lang),
  };
}
