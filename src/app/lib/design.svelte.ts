// The site's look. Four designs, picked from a small menu and remembered on this device.
export const DESIGNS = [
  { id: "library", name: "Library" },
  { id: "riso", name: "Riso" },
  { id: "nocturne", name: "Nocturne" },
  { id: "bauhaus", name: "Bauhaus" },
] as const;
export type DesignId = (typeof DESIGNS)[number]["id"];

const KEY = "year-in-books:design";
const isDesign = (v: unknown): v is DesignId => DESIGNS.some((d) => d.id === v);

function saved(): DesignId {
  try {
    const url = new URLSearchParams(location.search).get("design");
    if (isDesign(url)) return url;
    const v = localStorage.getItem(KEY);
    if (isDesign(v)) return v;
  } catch {}
  return "library";
}

export const design = $state({ id: "library" as DesignId });

function apply(id: DesignId) {
  design.id = id;
  document.documentElement.dataset.design = id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
}

/** Called once before the app mounts, so the page never flashes the wrong design. */
export function initDesign() {
  apply(saved());
}

export function setDesign(id: DesignId) {
  apply(id);
  try {
    localStorage.setItem(KEY, id);
  } catch {}
}
