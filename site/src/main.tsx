import { hydrateRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import type { Lang, Text } from "./text/type";

/** Each page ships only its own language. */
const texts: Record<Lang, () => Promise<{ default: Text }>> = {
  en: () => import("./text/en"),
  pl: () => import("./text/pl"),
  de: () => import("./text/de"),
  es: () => import("./text/es"),
};
const lang = document.documentElement.lang as Lang;
const { default: text } = await texts[lang]();
const root = document.getElementById("root")!;
// The dev server has no finished page to wake up.
if (!root.firstElementChild) (await import("react-dom/client")).createRoot(root).render(<App lang={lang} t={text} />);
else hydrateRoot(root, <App lang={lang} t={text} />);
