import { mount } from "svelte";
import App from "./App.svelte";
import { initLang } from "./i18n/index.svelte";
import { initDesign } from "./lib/design.svelte";
import "./app.css";

initDesign();
initLang().then(() => mount(App, { target: document.getElementById("app")! }));
