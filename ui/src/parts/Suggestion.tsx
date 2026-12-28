import { ChevronRight } from "lucide-react";
import { go, useStore } from "../lib/store";
import { suggest } from "../lib/planner";
import type { Entry } from "../lib/types";
import { t } from "../lib/i18n";

/** The model planner's advice, always with its reason. */
export function SuggestionLine({ task, full }: { task: Entry; full?: boolean }) {
  const profiles = useStore((s) => s.settings.profiles);
  const entries = useStore((s) => s.snap?.entries ?? []);
  const s = suggest(task, profiles, entries);
  if (!s) {
    return (
      <div className="suggest">
        <button type="button" className="row-link" onClick={() => go("settings")}>
          <span className="grow">{t("Which AI should do this?")}</span>
          <ChevronRight size={16} strokeWidth={1.75} aria-hidden />
        </button>
        {full && <p className="hint">{t("Say which tools you use, and Niobium suggests one for each task.")}</p>}
      </div>
    );
  }
  const name = [s.profile.name, s.profile.model].filter(Boolean).join(", ");
  return (
    <p className="suggest" title={full ? undefined : s.why}>
      <span>{t("Suggested:")} <b>{name}</b></span>
      {full && <> {s.why}{s.profile.note && ` ${s.profile.note}`}{s.others.length > 0 && ` ${t("Also possible: {list}.", { list: s.others.map((o) => o.name).join(", ") })}`}</>}
    </p>
  );
}
