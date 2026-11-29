import { mount } from "svelte";
import App from "./App.svelte";
import { initLang } from "./i18n/index.svelte";
import "./app.css";

initLang().then(() => mount(App, { target: document.getElementById("app")! }));
