// Small shared UI helpers: the floating tooltip, cover URLs and spine colours.

/**
 * The shared tooltip. `y` is where it sits above the pointer; `yBelow` is used instead when
 * there's no room above (near the top of the screen).
 */
export const tip = $state({ show: false, x: 0, y: 0, yBelow: 0, html: "" });

/** The element whose tooltip is showing. */
let owner: Element | null = null;
/** When the last touch began, to ignore the focus event a tap fires right after it. */
let lastTouch = 0;
let listening = false;

function hideTip() {
  tip.show = false;
  owner = null;
}

/*
  On touch screens a tooltip stays up after the finger lifts (there's no hover to end), so it
  closes when the page scrolls, the window resizes, or someone taps anywhere else.
*/
function listenOnce() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("scroll", hideTip, { capture: true, passive: true });
  window.addEventListener("resize", hideTip, { passive: true });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (owner && !owner.contains(e.target as Node)) hideTip();
    },
    { capture: true }
  );
}

/**
 * Svelte action: shows `html` in the shared tooltip. With a mouse it follows the pointer while
 * hovering; on a touch screen a tap opens it (a second tap, a tap elsewhere or a scroll closes
 * it); with a keyboard it shows on focus. On a link, the first tap shows the tooltip and a
 * second tap follows the link.
 */
export function tooltip(node: HTMLElement | SVGElement, html: string) {
  let content = html;
  const isLink = node instanceof HTMLAnchorElement && !!node.href;
  /** Whether the current tap may follow the link (its tooltip was already open). */
  let followLink = false;
  listenOnce();
  // Holding a finger on an item shouldn't start selecting text or open the iPhone callout.
  node.classList.add("has-tip");

  const showAt = (x: number, y: number, yBelow: number) => {
    if (!content) return;
    owner = node;
    tip.html = content;
    tip.x = x;
    tip.y = y;
    tip.yBelow = yBelow;
    tip.show = true;
  };
  const enter = (e: PointerEvent) => {
    if (e.pointerType === "mouse") showAt(e.clientX, e.clientY, e.clientY + 24);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || owner !== node) return;
    tip.x = e.clientX;
    tip.y = e.clientY;
    tip.yBelow = e.clientY + 24;
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && owner === node) hideTip();
  };
  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    lastTouch = Date.now();
    followLink = isLink && owner === node && tip.show;
    if (owner === node && tip.show) {
      if (!isLink) hideTip();
    }
    // Above the finger, or below it with room for the fingertip.
    else showAt(e.clientX, e.clientY - 28, e.clientY + 44);
  };
  const click = (e: Event) => {
    if (isLink && Date.now() - lastTouch < 800 && !followLink) e.preventDefault();
  };
  // The browser took the touch over for scrolling.
  const cancel = () => {
    if (owner === node) hideTip();
  };
  const focus = () => {
    if (Date.now() - lastTouch < 800) return;
    const r = node.getBoundingClientRect();
    showAt(r.left + r.width / 2, r.top, r.bottom + 12);
  };
  const blur = () => {
    if (owner === node && Date.now() - lastTouch > 800) hideTip();
  };

  node.addEventListener("pointerenter", enter as EventListener);
  node.addEventListener("pointermove", move as EventListener);
  node.addEventListener("pointerleave", leave as EventListener);
  node.addEventListener("pointerdown", down as EventListener);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("click", click);
  node.addEventListener("focus", focus);
  node.addEventListener("blur", blur);
  return {
    update(next: string) {
      content = next;
      if (owner === node) tip.html = next;
    },
    destroy() {
      if (owner === node) hideTip();
      node.removeEventListener("pointerenter", enter as EventListener);
      node.removeEventListener("pointermove", move as EventListener);
      node.removeEventListener("pointerleave", leave as EventListener);
      node.removeEventListener("pointerdown", down as EventListener);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("click", click);
      node.removeEventListener("focus", focus);
      node.removeEventListener("blur", blur);
    },
  };
}

export function esc(s: string | number | null | undefined): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Covers go through our Worker so they're same-origin (needed for "save as image"). */
export function coverSrc(url: string | null): string | null {
  return url ? `/api/img?u=${encodeURIComponent(url)}` : null;
}

/** Bookcloth colours for spines, set in app.css as --cloth-0 … --cloth-9. */
export const CLOTH = Array.from({ length: 10 }, (_, i) => `var(--cloth-${i})`);
export function clothFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CLOTH[h % CLOTH.length];
}

