<script lang="ts">
  // The home page. The app shows it when no recap is open; the build also renders it to plain
  // HTML for each language (src/prerender.ts) so search engines can read it without JavaScript.
  import { CLOTH } from "./lib/ui.svelte";
  import { t, i18n, LANGS, LANG_NAMES, type Lang } from "./i18n/index.svelte";
  import { chromeIntent, inAppBrowser, isTouchDevice, platform } from "./lib/device";
  import { siteOrigin } from "./lib/site";
  import { homePath } from "./i18n/state";

  type FileError = "" | "empty" | "notExport" | "noBooks" | "noYears" | "unreadable";
  let {
    name = $bindable(""),
    canReopen = false,
    error = "",
    fileError = "",
    prerender = false,
    onfile = () => {},
    onopenlast = () => {},
    onforget = () => {},
    onexample = () => {},
    onname = () => {},
    onlang = () => {},
  }: {
    name?: string;
    /** A recap is saved on this device: offer to reopen it instead of the upload steps. */
    canReopen?: boolean;
    error?: "" | "buildFailed" | "sharedFailed";
    fileError?: FileError;
    /** Rendering at build time: no browser, so show the computer steps and nothing device-specific. */
    prerender?: boolean;
    onfile?: (file: File | undefined) => void;
    onopenlast?: () => void;
    onforget?: () => void;
    onexample?: (e: MouseEvent) => void;
    onname?: () => void;
    onlang?: (lang: Lang) => void;
  } = $props();

  const EXPORT_URL = "https://www.goodreads.com/review/import";
  const COFFEE_URL = "https://buymeacoffee.com/gerardasbeq";

  // Phones get their own export steps; apps like Instagram get a nudge to open a real browser.
  // (`prerender` never changes, so reading it once is fine.)
  // svelte-ignore state_referenced_locally
  const device = prerender ? "other" : platform();
  // svelte-ignore state_referenced_locally
  const inApp = prerender ? null : inAppBrowser();
  // svelte-ignore state_referenced_locally
  let guide = $state<"phone" | "computer">(!prerender && isTouchDevice() ? "phone" : "computer");
  let dragging = $state(false);
  let sentLink = $state(false);
  let copiedPage = $state(false);

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragging = false;
    onfile(e.dataTransfer?.files?.[0]);
  }

  /** Opens the phone's share sheet (or copies the link) so the page can be finished on a computer. */
  async function sendToSelf() {
    const url = `${siteOrigin()}${homePath(i18n.lang)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: t().app.brand, text: t().home.sendText, url });
        return;
      } catch (e) {
        if ((e as DOMException).name === "AbortError") return;
      }
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    sentLink = true;
  }

  async function copyPageLink() {
    await navigator.clipboard?.writeText(location.href).catch(() => {});
    copiedPage = true;
    setTimeout(() => (copiedPage = false), 2500);
  }
</script>

<div class="home-lang">
  <label class="visually-hidden" for="lang-home">{t().common.language}</label>
  <select id="lang-home" class="lang" value={i18n.lang} onchange={(e) => onlang((e.currentTarget as HTMLSelectElement).value as Lang)}>
    {#each LANGS as l}<option value={l}>{LANG_NAMES[l]}</option>{/each}
  </select>
</div>
<main class="home">
  <div class="home-shelf" aria-hidden="true">
    {#each Array.from({ length: 22 }) as _, i}
      <span style:background={CLOTH[(i * 7) % CLOTH.length]} style:height="{90 + ((i * 37) % 70)}px" style:width="{16 + ((i * 13) % 18)}px"></span>
    {/each}
  </div>
  {#if inApp}
    <aside class="inapp">
      <p class="inapp-title">{t().home.inAppTitle}</p>
      <p>{t().home.inAppText(inApp)}</p>
      <p>{t().home.inAppHow}</p>
      <div class="inapp-actions">
        {#if device === "android"}<a class="btn" href={chromeIntent(location.href)}>{t().home.inAppChrome}</a>{/if}
        <button class="btn ghost" onclick={copyPageLink}>{copiedPage ? t().app.linkCopied : t().home.inAppCopy}</button>
      </div>
    </aside>
  {/if}
  <h1 class="serif">{t().home.title}</h1>
  <p class="intro">{t().home.intro}</p>
  <p class="see-example"><a class="btn ghost" href="/example" onclick={onexample}>{t().home.example}</a></p>

  {#if error}<p class="error">{t().app[error]}</p>{/if}

  {#if canReopen}
    <div class="again">
      <button class="btn" onclick={onopenlast}>{t().home.openLast}</button>
      <button class="btn ghost" onclick={onforget}>{t().home.useOther}</button>
    </div>
  {:else}
    <div class="guide-switch" role="group" aria-label={t().home.guideLabel}>
      <button class:on={guide === "phone"} aria-pressed={guide === "phone"} onclick={() => (guide = "phone")}>{t().home.onPhone}</button>
      <button class:on={guide === "computer"} aria-pressed={guide === "computer"} onclick={() => (guide = "computer")}>{t().home.onComputer}</button>
    </div>
    {#if guide === "phone"}
      <ol class="steps phone-steps">
        <li>
          {t().home.phoneStep1}
          <a class="btn open-goodreads" href={EXPORT_URL} target="_blank" rel="noopener">{t().home.phoneOpen}</a>
          <span class="tip">{t().home.phoneTipApp} {t().home.phoneTipDesktop[device]}</span>
        </li>
        <li>
          {t().home.phoneStep2[0]}<strong>{t().home.phoneStep2[1]}</strong>{t().home.phoneStep2[2]}
          {#if t().home.phoneSave[device]}<span class="tip">{t().home.phoneSave[device]}</span>{/if}
        </li>
        <li>{t().home.phoneStep3[device]}</li>
      </ol>
      <p class="send">
        <span>{t().home.sendTitle}</span>
        <button class="btn ghost" onclick={sendToSelf}>{t().home.sendButton}</button>
      </p>
      {#if sentLink}<p class="small muted send-note">{t().home.sendCopied}</p>{/if}
    {:else}
      <ol class="steps">
        <li>{t().home.step1[0]}<a href={EXPORT_URL} target="_blank" rel="noopener">{t().home.step1[1]}</a>{t().home.step1[2]}</li>
        <li>{t().home.step2[0]}<strong>{t().home.step2[1]}</strong>{t().home.step2[2]}</li>
        <li>{t().home.step3}</li>
      </ol>
    {/if}

    <label class="name">
      <span>{t().home.nameLabel}</span>
      <input bind:value={name} oninput={onname} placeholder={t().home.namePlaceholder} autocomplete="given-name" />
    </label>

    <label
      class="drop"
      class:dragging
      ondragover={(e) => { e.preventDefault(); dragging = true; }}
      ondragleave={() => (dragging = false)}
      ondrop={onDrop}
    >
      <input type="file" accept=".csv,text/csv" class="visually-hidden" onchange={(e) => onfile((e.currentTarget as HTMLInputElement).files?.[0])} />
      <span class="slot" aria-hidden="true"></span>
      <span class="serif dropTitle">{t().home.dropTitle}</span>
      {#if guide === "phone"}
        <span>{t().home.dropTextTouch[0]}<code>goodreads_library_export.csv</code>{t().home.dropTextTouch[1]}</span>
      {:else}
        <span>{t().home.dropText[0]}<code>goodreads_library_export.csv</code>{t().home.dropText[1]}</span>
      {/if}
    </label>
    {#if fileError}<p class="error">{t().home.errors[fileError]}</p>{/if}
  {/if}

  <p class="small muted fine">{t().home.privacy}</p>
  <p class="small"><a class="coffee-link" href={COFFEE_URL} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm12 1h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 3.5c-.6.8-.6 1.7 0 2.5M11.5 3.5c-.6.8-.6 1.7 0 2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg> {t().support.small}</a></p>

  <section class="faq" aria-labelledby="faq-title">
    <h2 id="faq-title" class="serif">{t().faq.title}</h2>
    {#each t().faq.items as [q, a]}
      <details>
        <summary>{q}</summary>
        <p>{a}</p>
      </details>
    {/each}
  </section>
</main>

<style>
  .home { width: var(--page); margin: 0 auto; padding: clamp(3rem, 10vh, 7rem) 0 4rem; max-width: 900px; }
  .home-shelf { display: flex; align-items: flex-end; gap: 2px; border-bottom: 10px solid var(--ink); padding: 0 4px; margin-bottom: 2.5rem; max-width: 520px; overflow: hidden; }
  .home-shelf span { flex: none; border-radius: 3px 3px 1px 1px; box-shadow: var(--spine-shade); }
  h1 { margin: 0; }
  .home h1 { font-size: clamp(2.6rem, 7.5vw, 5.4rem); line-height: 0.98; font-weight: 760; letter-spacing: -0.025em; font-variation-settings: "opsz" 72; max-width: 13ch; }
  .intro { font-size: 1.15rem; max-width: 48ch; margin: 1.5rem 0 2rem; color: var(--ink-2); }
  .steps { margin: 0 0 1.75rem; padding-inline-start: 1.3rem; max-width: 56ch; display: grid; gap: 0.45rem; }
  .steps li::marker { font-family: var(--serif); font-weight: 700; }
  .name { display: grid; gap: 0.35rem; max-width: 22rem; margin-bottom: 1.25rem; font-size: 0.9rem; color: var(--ink-2); }
  .name input { padding: 0.65rem 1rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); color: var(--ink); }
  .name input:focus { border-color: var(--ink); outline: none; }
  .drop {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 0.5rem;
    max-width: 640px;
    padding: 2.25rem 1.5rem 2rem;
    border-radius: var(--radius-m);
    border: 2px dashed var(--ink-3);
    background: var(--white);
    text-align: center;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
  }
  .drop:hover, .drop.dragging, .drop:focus-within { border-color: var(--ink); background: var(--stock); }
  .slot { width: 120px; height: 14px; border-radius: 999px; background: var(--ink); box-shadow: inset 0 4px 6px rgb(0 0 0 / 0.5); margin-bottom: 0.5rem; }
  .dropTitle { font-size: 1.5rem; font-weight: 700; font-style: italic; }
  .drop code { font-size: 0.88em; background: var(--stock); padding: 0.05em 0.35em; border-radius: 4px; }
  .again { display: flex; gap: 0.6rem; flex-wrap: wrap; }
  .see-example { margin: -0.75rem 0 2rem; }
  .guide-switch { display: inline-flex; margin-bottom: 1.25rem; border: 2px solid var(--ink); }
  .guide-switch button { padding: 0.5rem 1rem; border: 0; background: transparent; font-weight: 600; cursor: pointer; }
  .guide-switch button + button { border-inline-start: 2px solid var(--ink); }
  .guide-switch button.on { background: var(--ink); color: var(--paper); }
  .phone-steps { gap: 1rem; }
  .open-goodreads { display: flex; justify-content: center; margin: 0.6rem 0 0.5rem; max-width: 22rem; }
  .tip { display: block; margin-top: 0.35rem; font-size: 0.88rem; color: var(--ink-2); }
  .send { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: -0.5rem 0 1.75rem; color: var(--ink-2); }
  .send .btn { padding: 0.4rem 0.9rem; font-size: 0.9rem; }
  .send-note { margin: 0 0 1.25rem; max-width: 48ch; }
  .inapp { margin: 0 0 2rem; padding: 1rem 1.25rem; background: var(--white); border: 3px solid var(--ink); border-inline-start-width: 12px; border-inline-start-color: var(--red); max-width: 40rem; }
  .inapp p { margin: 0 0 0.5rem; }
  .inapp-title { font-weight: 700; font-size: 1.15rem; }
  .inapp-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
  .error { color: var(--error); max-width: 60ch; }
  .fine { margin-top: 2rem; max-width: 62ch; }
  .lang { padding: 0.45rem 0.8rem; border-radius: 999px; border: 1.5px solid var(--rule); background: var(--white); }
  .home-lang { position: absolute; top: 1rem; right: max(1.25rem, (100vw - 1080px) / 2); }
  .coffee-link { display: inline-flex; align-items: center; gap: 0.4rem; }

  /* Questions: a plain list that opens one answer at a time, readable without JavaScript. */
  .faq { margin-top: 4rem; max-width: 62ch; }
  .faq h2 { margin: 0 0 1rem; font-size: 1.6rem; font-weight: 700; }
  .faq details { border-top: 3px solid var(--ink); }
  .faq details:last-of-type { border-bottom: 3px solid var(--ink); }
  .faq summary { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.85rem 0; font-weight: 600; cursor: pointer; list-style: none; }
  .faq summary::-webkit-details-marker { display: none; }
  .faq summary::after { content: ""; flex: none; width: 0.8rem; height: 0.8rem; background: var(--ink); transition: transform 0.15s; }
  .faq details[open] summary::after { background: var(--red); border-radius: 50%; }
  .faq summary:hover::after { background: var(--red); }
  .faq details p { margin: 0 0 1.1rem; color: var(--ink-2); }
</style>
