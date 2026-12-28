import { go, useStore } from "../lib/store";
import { suggest } from "../lib/planner";
import type { Entry } from "../lib/types";
import { t } from "../lib/i18n";

/** The model planner's advice, always with its reason. */
export function SuggestionLine({ task, full }: { task: Entry; full?: boolean }) {
  const profiles = useStore((s) => s.settings.profiles);
  const entries = useStore((s) => s.snap?.entries ?? []);
  const s = suggest(task, profiles, entries);
  if (!s) return <p className="suggest"><button type="button" className="link" onClick={() => go("settings")}>{t("Which AI should do this?")}</button>{full && " " + t("Say which tools you use, and Niobium suggests one for each task.")}</p>;
  const name = [s.profile.name, s.profile.model].filter(Boolean).join(", ");
  return (
    <p className="suggest" title={full ? undefined : s.why}>
      <span>{t("Suggested:")} <b>{name}</b></span>
      {full && <> {s.why}{s.profile.note && ` ${s.profile.note}`}{s.others.length > 0 && ` ${t("Also possible: {list}.", { list: s.others.map((o) => o.name).join(", ") })}`}</>}
    </p>
  );
}
