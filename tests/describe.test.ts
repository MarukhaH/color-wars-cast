import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import type { Game } from "@/lib/cast/types";

function game(): Game {
  let red = 5;
  let blue = 5;
  const turns = Array.from({ length: 200 }, (_, turn) => {
    if (turn > 0) {
      red += turn >= 100 && turn < 120 ? 3 : 1;
      blue += 1;
    }
    return { turn, red, blue, board: ".".repeat(1224) };
  });
  return {
    id: "t",
    red: "Ada",
    blue: "Bo",
    result: {
      winner: "red",
      reason: "territory",
      territory: { red: 300, blue: 250 },
    },
    turns,
    sample: false,
    stakes: {
      red: { rank: 1, points: 42, w: 14, d: 0, l: 1 },
      blue: { rank: 3, points: 39, w: 13, d: 0, l: 2 },
    },
  };
}

describe("describeUpdate", () => {
  it("starts with the energy tag, names both players and stays short", () => {
    const g = game();
    const u = summarizeSince(g, 0, 150, 3);
    const text = describeUpdate(u, stateAt(g, 150));
    expect(text.startsWith(ENERGY_TAGS[u.energy] + " ")).toBe(true);
    expect(text).toContain("Ada");
    expect(text).toContain("Bo");
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(60);
  });

  it("gives both records before the game and no winner", () => {
    const g = game();
    const text = describeUpdate(pregameUpdate(g), stateAt(g, 0));
    expect(text).toContain("14-0-1");
    expect(text).toContain("13-0-2");
    expect(text).not.toMatch(/\bwins?\b|\bwon\b|\bbeats?\b/i);
  });

  it("names the winner only on the final", () => {
    const g = game();
    const text = describeUpdate(
      summarizeSince(g, 190, 199, 8),
      stateAt(g, 199),
    );
    expect(text).toMatch(/Ada (wins|beats)/);
  });
});
