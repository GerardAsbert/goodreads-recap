import { mount } from "svelte";
import App from "./App.svelte";
import { initLang } from "./i18n/index.svelte";
import "./app.css";

initLang().then(() => {
  // The build put a plain-HTML copy of the home page here for search engines; the app replaces it.
  const target = document.getElementById("app")!;
  target.replaceChildren();
  mount(App, { target });
});
