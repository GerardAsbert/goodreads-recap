// Small shared UI helpers: the floating tooltip, cover URLs and spine colours.

export const tip = $state({ show: false, x: 0, y: 0, html: "" });

/** Svelte action: shows `html` in the shared tooltip while hovering or focusing the element. */
export function tooltip(node: HTMLElement | SVGElement, html: string) {
  let content = html;
  const move = (e: PointerEvent) => {
    tip.x = e.clientX;
    tip.y = e.clientY;
  };
  const show = (e: Event) => {
    if (!content) return;
    tip.html = content;
    tip.show = true;
    if (e instanceof PointerEvent) move(e);
    else {
      const r = node.getBoundingClientRect();
      tip.x = r.left + r.width / 2;
      tip.y = r.top;
    }
  };
  const hide = () => (tip.show = false);
  node.addEventListener("pointerenter", show);
  node.addEventListener("pointermove", move as EventListener);
  node.addEventListener("pointerleave", hide);
  node.addEventListener("focus", show);
  node.addEventListener("blur", hide);
  return {
    update(next: string) {
      content = next;
    },
    destroy() {
      node.removeEventListener("pointerenter", show);
      node.removeEventListener("pointermove", move as EventListener);
      node.removeEventListener("pointerleave", hide);
      node.removeEventListener("focus", show);
      node.removeEventListener("blur", hide);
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

/** Bookcloth colours for the decorative shelf. Picked per book, stable across renders. */
/** Bookcloth colours for spines, set in app.css as --cloth-0 … --cloth-9. */
export const CLOTH = Array.from({ length: 10 }, (_, i) => `var(--cloth-${i})`);
export function clothFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CLOTH[h % CLOTH.length];
}

