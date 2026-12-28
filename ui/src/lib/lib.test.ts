import { describe, expect, it } from "vitest";
import { ago, areaBadges, dayName, options, steps } from "./text";
import { suggest } from "./planner";
import { lookUp } from "./glossary";
import type { Entry, Profile } from "./types";

const p = (o: Partial<Profile>): Profile => ({ id: o.name ?? "x", name: "x", model: "", sizes: [], types: [], note: "", on: true, ...o });

describe("planner", () => {
  const a = p({ name: "A", sizes: ["L"], types: ["logic"] });
  const b = p({ name: "B", sizes: ["S", "M"] });
  const c = p({ name: "C", sizes: ["S"], types: ["ui"] });
  it("follows what the user marked", () => {
    expect(suggest({ size: "L", type: "logic" }, [b, a, c])?.profile.name).toBe("A");
    expect(suggest({ size: "S", type: "ui" }, [a, b, c])?.profile.name).toBe("C");
    expect(suggest({ size: "M", type: "ui" }, [a, b, c])?.profile.name).toBe("B");
  });
  it("uses the user's order for ties and ignores switched-off profiles", () => {
    const d = p({ name: "D", sizes: ["S", "M"] });
    expect(suggest({ size: "M", type: "data" }, [d, b])?.profile.name).toBe("D");
    expect(suggest({ size: "M", type: "data" }, [{ ...d, on: false }, b])?.profile.name).toBe("B");
    expect(suggest({ size: "M", type: "" }, [])).toBeNull();
  });
  it("is honest when nothing fits", () => {
    expect(suggest({ size: "S", type: "data" }, [a])?.why).toContain("closest");
  });
  it("learns from real works vs failed verdicts", () => {
    const x = p({ name: "AgentX", sizes: ["S", "M"], types: ["ui"] });
    const y = p({ name: "AgentY", sizes: ["S", "M"], types: ["ui"] });
    const history = [
      { kind: "change", status: "failed", claimed: false, agent: "AgentX", type: "ui", task: "" },
      { kind: "change", status: "failed", claimed: false, agent: "AgentX", type: "ui", task: "" },
      { kind: "change", status: "works", claimed: false, agent: "AgentY", type: "ui", task: "" },
      { kind: "change", status: "works", claimed: false, agent: "AgentY", type: "ui", task: "" },
    ] as unknown as Entry[];
    const res = suggest({ size: "S", type: "ui" }, [x, y], history);
    expect(res?.profile.name).toBe("AgentY");
    expect(res?.why).toContain("Worked 2 of 2 times");
  });
});

describe("text", () => {
  it("reads steps in any list style", () => {
    expect(steps("1. Open\n   the app\n2) Click\n- [ ] See")).toEqual(["Open the app", "Click", "See"]);
    expect(steps("Just look at it")).toEqual(["Just look at it"]);
  });
  it("reads options with good and bad sides", () => {
    const e = { sections: [{ title: "Options", body: "### Here\nGood: private\n- Bad: alone\nMore\n### There\nx" }] } as unknown as Entry;
    expect(options(e)).toEqual([
      { name: "Here", good: ["private"], bad: ["alone"], text: "More" },
      { name: "There", good: [], bad: [], text: "x" },
    ]);
  });
  it("tells time like a person", () => {
    const now = new Date("2026-12-26T10:00:00");
    expect(ago("2026-12-26T09:59", now)).toBe("1 minute ago");
    expect(ago("2026-12-26T07:00", now)).toBe("3 hours ago");
    expect(ago("2026-12-25T23:50", now)).toBe("yesterday");
    expect(ago("2025-12-01T10:00", now)).toBe("Dec 1, 2025");
    expect(dayName("2026-12-23T10:00", now)).toBe("Wednesday");
  });
  it("explains jargon", () => {
    expect(lookUp("Databases")).toContain("information");
    expect(lookUp("flower")).toBeUndefined();
  });
  it("maps file paths to calm area badges", () => {
    expect(areaBadges(["ui/src/styles.css", "ui/src/screens/Home.tsx", "core/src/git.rs", "app/src/main.rs"])).toEqual(["Look & layout", "Screens", "Core logic"]);
  });
});
