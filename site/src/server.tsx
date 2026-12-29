import { renderToString } from "react-dom/server";
import { App } from "./App";
import de from "./text/de";
import en from "./text/en";
import es from "./text/es";
import pl from "./text/pl";
import { LANGS, type Lang, type Text } from "./text/type";

const texts: Record<Lang, Text> = { en, pl, de, es };
export const pages = LANGS.map((lang) => ({ lang, title: texts[lang].title, description: texts[lang].description, html: renderToString(<App lang={lang} t={texts[lang]} />) }));
