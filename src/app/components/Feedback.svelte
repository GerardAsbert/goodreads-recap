<script lang="ts">
  // The suggestions box under "Enjoyed your recap?". Sends the text to /api/feedback, which
  // emails it to the site's owner. Nothing else about the reader is sent.
  import { i18n, t } from "../i18n/index.svelte";

  let { year }: { year: number | "all" } = $props();

  let message = $state("");
  let contact = $state("");
  /** A field people never see; bots that fill in every field are ignored by the server. */
  let website = $state("");
  let status = $state<"idle" | "sending" | "sent" | "failed" | "limited">("idle");

  async function send(e: SubmitEvent) {
    e.preventDefault();
    if (status === "sending" || message.trim().length < 3) return;
    status = "sending";
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), contact: contact.trim(), lang: i18n.lang, year, website }),
      });
      if (res.ok) {
        status = "sent";
        message = "";
        contact = "";
      } else {
        status = res.status === 429 ? "limited" : "failed";
      }
    } catch {
      status = "failed";
    }
  }
</script>

<aside class="feedback" aria-labelledby="feedback-title">
  <h2 id="feedback-title" class="serif">{t().feedback.title}</h2>
  <p class="lead">{t().feedback.text}</p>
  <form onsubmit={send}>
    <label class="field">
      <span class="visually-hidden">{t().feedback.label}</span>
      <textarea bind:value={message} rows="4" maxlength="4000" placeholder={t().feedback.placeholder} required minlength="3"></textarea>
    </label>
    <label class="field">
      <span class="small">{t().feedback.emailLabel}</span>
      <input type="email" bind:value={contact} maxlength="200" autocomplete="email" />
    </label>
    <label class="trap" aria-hidden="true">
      Website
      <input bind:value={website} tabindex="-1" autocomplete="off" />
    </label>
    <div class="actions">
      <button class="btn" type="submit" disabled={status === "sending"}>
        {status === "sending" ? t().feedback.sending : t().feedback.send}
      </button>
      <p class="status" role="status">
        {#if status === "sent"}{t().feedback.sent}{:else if status === "failed"}{t().feedback.failed}{:else if status === "limited"}{t().feedback.limited}{/if}
      </p>
    </div>
    <p class="small muted privacy">{t().feedback.privacy}</p>
  </form>
</aside>

<style>
  .feedback { margin: 0 0 3rem; padding: 1.75rem 2rem; background: var(--white); border: 3px solid var(--ink); }
  h2 { margin: 0 0 0.35rem; font-size: 1.5rem; font-weight: 700; }
  .lead { margin: 0 0 1.1rem; max-width: 60ch; color: var(--ink-2); }
  form { display: grid; gap: 0.85rem; max-width: 40rem; }
  .field { display: grid; gap: 0.35rem; }
  textarea,
  input {
    width: 100%;
    padding: 0.7rem 0.8rem;
    border: 2px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    font: inherit;
  }
  textarea { resize: vertical; min-height: 6.5rem; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1rem; }
  .btn:disabled { opacity: 0.5; cursor: default; }
  .status { margin: 0; font-weight: 600; }
  .privacy { margin: 0; }
  /* The bot trap: off screen, out of the tab order and hidden from screen readers. */
  .trap { position: absolute; inset-inline-start: -10000px; width: 1px; height: 1px; overflow: hidden; }
  @media (max-width: 560px) {
    .feedback { padding: 1.4rem 1.25rem; }
  }
</style>
