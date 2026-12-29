import { MotionConfig } from "motion/react";
import { AppWindow, Bot, ChevronDown, ChevronRight, FileText, Folder, GitBranch, Globe, Languages, ShieldAlert, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { file, LINKS } from "./links";
import { Ask } from "./parts/Ask";
import { AGENTS } from "./marks";
import { Desk } from "./parts/Desk";
import { End } from "./parts/End";
import { Handoff } from "./parts/Handoff";
import { Past } from "./parts/Past";
import { Title } from "./parts/Title";
import { Caption, Logo, Mark, Windows } from "./parts/ui";
import { type Lang, LANGS, NAMES, type Text } from "./text/type";

const QUESTIONS = [GitBranch, Bot, ShieldAlert, Globe, Trash2, AppWindow];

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
            <Title t={t.hero.title} />
            <div className="pitch">
              <p className="lead">{t.hero.lead}</p>
              <Get t={t.hero} />
            </div>
            <div className="knows">
              <p>{t.hero.works}</p>
              <ul>{AGENTS.map(([k, name]) => <li key={k}><Mark name={k} size={20} />{name}</li>)}</ul>
            </div>
            <p className="try">{t.hero.try}</p>
            <Desk t={t.desk} onMood={setDone} />
          </div>
        </section>
        <Handoff t={t.handoff} />
        <Past t={t.past} />
        <Ask t={t} lang={lang} />
        <section className="folder wrap split">
          <header>
            <h2 className="display">{t.folder.title}</h2>
            <p className="lead">{t.folder.lead}</p>
            <p className="soft">{t.folder.online}</p>
          </header>
          <div className="explorer">
            <Caption><Folder size={16} strokeWidth={1.5} />niobium</Caption>
            <p className="where"><Folder size={16} strokeWidth={1.5} aria-hidden />bean-garden<ChevronRight size={14} aria-hidden /><b>niobium</b></p>
            <dl>
              <div className="heads" aria-hidden><dt>{t.folder.name}</dt><dd>{t.folder.what}</dd></div>
              {t.folder.files.map(([name, what]) => <div key={name}><dt>{name.endsWith("/") ? <Folder size={20} strokeWidth={1.5} aria-hidden /> : <FileText size={20} strokeWidth={1.5} aria-hidden />}{name}</dt><dd>{what}</dd></div>)}
            </dl>
          </div>
        </section>
        <section className="faq wrap split" id="faq">
          <header><h2 className="display">{t.faq.title}</h2></header>
          <div>
            {t.faq.items.map((q, i) => {
              const Icon = QUESTIONS[i];
              return (
              <details key={q.title} name="faq">
                <summary><Icon size={20} strokeWidth={1.5} aria-hidden /><span>{q.title}</span><ChevronDown size={20} strokeWidth={1.75} aria-hidden /></summary>
                <p>{q.text}</p>
              </details>
              );
            })}
          </div>
        </section>
        <End t={t.end}><Get t={t.hero} /></End>
      </main>
      <footer className="wrap">
        <div>
          <a href={LINKS.source}><Mark name="github" size={16} />{t.nav.source}</a>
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
  const [offer, setOffer] = useState(false);
  // The bar takes the night material while the past is under it.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setNight(e.isIntersecting), { rootMargin: "-28px 0px -93% 0px" });
    seen.observe(document.querySelector(".past")!);
    // The button at the top right comes when the big one has left.
    const gone = new IntersectionObserver(([e]) => setOffer(!e.isIntersecting && e.boundingClientRect.top < 0));
    gone.observe(document.querySelector(".hero .get")!);
    return () => (seen.disconnect(), gone.disconnect());
  }, []);
  return (
    <header className={`top${night ? " night" : ""}`}>
      <div className="wrap">
        <a className="name" href={home(lang)}><Logo size={28} />Niobium</a>
        <nav>
          <a href="#how">{t.nav.how}</a>
          <a href="#faq">{t.nav.faq}</a>
          <a href={LINKS.source}><Mark name="github" size={16} />{t.nav.source}</a>
        </nav>
        <label className="lang">
          <Languages size={16} strokeWidth={1.75} aria-hidden />
          <select aria-label={t.nav.language} value={lang} onChange={(e) => (remember(e.target.value), location.assign(home(e.target.value as Lang)))}>
            {LANGS.map((l) => <option key={l} value={l} lang={l}>{NAMES[l]}</option>)}
          </select>
        </label>
        <a className="btn offer" data-on={offer || undefined} href={LINKS.download} tabIndex={offer ? undefined : -1} aria-hidden={!offer}><Windows size={14} />{t.hero.get}</a>
      </div>
    </header>
  );
}

const Get = ({ t }: { t: Text["hero"] }) => (
  <div className="get">
    <a className="btn accent big" href={LINKS.download}><Windows size={16} />{t.get}</a>
    <small>{t.note}</small>
  </div>
);
