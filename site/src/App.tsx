import { MotionConfig, useInView } from "motion/react";
import { ChevronDown, Download, Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { file, LINKS } from "./links";
import { Ask } from "./parts/Ask";
import { Desk } from "./parts/Desk";
import { Handoff } from "./parts/Handoff";
import { Past } from "./parts/Past";
import { Logo } from "./parts/ui";
import { type Lang, LANGS, NAMES, type Text } from "./text/type";

const home = (l: Lang) => file(l === "en" ? "" : `${l}/`);
const remember = (l: string) => {
  try {
    localStorage.setItem("lang", l);
  } catch {}
};

export function App({ lang, t }: { lang: Lang; t: Text }) {
  const [done, setDone] = useState(false);
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">{t.skip}</a>
      <Header lang={lang} t={t} />
      <main id="main">
        <section className="hero" data-done={done || undefined}>
          <div className="wrap">
            <h1 className="display giant"><span>{t.hero.title[0]}</span> <span>{t.hero.title[1]}</span></h1>
            <div className="pitch">
              <p className="lead">{t.hero.lead}</p>
              <Get t={t.hero} />
            </div>
            <p className="try">{t.hero.try}</p>
            <Desk t={t.desk} onMood={setDone} />
          </div>
        </section>
        <Handoff t={t.handoff} />
        <Past t={t.past} />
        <Ask t={t.ask} lang={lang} />
        <section className="folder wrap split">
          <header>
            <h2 className="display">{t.folder.title}</h2>
            <p className="lead">{t.folder.lead}</p>
            <p className="soft">{t.folder.online}</p>
          </header>
          <dl>
            <div className="root"><dt>niobium/</dt></div>
            {t.folder.files.map(([name, what]) => <div key={name}><dt>{name}</dt><dd>{what}</dd></div>)}
          </dl>
        </section>
        <section className="faq wrap split" id="faq">
          <header><h2 className="display">{t.faq.title}</h2></header>
          <div>
            {t.faq.items.map((q) => (
              <details key={q.title} name="faq">
                <summary>{q.title}<ChevronDown size={20} strokeWidth={1.75} aria-hidden /></summary>
                <p>{q.text}</p>
              </details>
            ))}
          </div>
        </section>
        <End t={t} />
      </main>
      <footer className="wrap">
        <div>
          <a href={LINKS.source}>{t.nav.source}</a>
          <a href={LINKS.install}>{t.foot.install}</a>
          <a href={LINKS.licence}>{t.foot.licence}</a>
          <a href={LINKS.others}>{t.foot.others}</a>
        </div>
        <nav aria-label={t.nav.language}>{LANGS.map((l) => <a key={l} href={home(l)} hrefLang={l} lang={l} aria-current={l === lang ? "page" : undefined} onClick={() => remember(l)}>{NAMES[l]}</a>)}</nav>
        <p>{t.foot.free}</p>
      </footer>
    </MotionConfig>
  );
}

function Header({ lang, t }: { lang: Lang; t: Text }) {
  const [night, setNight] = useState(false);
  // The bar takes the night material while the past is under it.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setNight(e.isIntersecting), { rootMargin: "-28px 0px -93% 0px" });
    seen.observe(document.querySelector(".past")!);
    return () => seen.disconnect();
  }, []);
  return (
    <header className={`top${night ? " night" : ""}`}>
      <div className="wrap">
        <a className="name" href={home(lang)}><Logo size={28} />Niobium</a>
        <nav>
          <a href="#how">{t.nav.how}</a>
          <a href="#faq">{t.nav.faq}</a>
          <a href={LINKS.source}>{t.nav.source}</a>
        </nav>
        <label className="lang">
          <Languages size={16} strokeWidth={1.75} aria-hidden />
          <select aria-label={t.nav.language} value={lang} onChange={(e) => (remember(e.target.value), location.assign(home(e.target.value as Lang)))}>
            {LANGS.map((l) => <option key={l} value={l} lang={l}>{NAMES[l]}</option>)}
          </select>
        </label>
      </div>
    </header>
  );
}

const Get = ({ t }: { t: Text["hero"] }) => (
  <div className="get">
    <a className="btn accent big" href={LINKS.download}><Download size={16} strokeWidth={1.75} aria-hidden />{t.get}</a>
    <small>{t.note}</small>
  </div>
);

function End({ t }: { t: Text }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  return (
    <section className="end wrap" ref={ref} data-seen={seen || undefined}>
      <Logo size={128} rise />
      <h2 className="display">{t.end.title}</h2>
      <p className="lead">{t.end.lead}</p>
      <Get t={t.hero} />
    </section>
  );
}
