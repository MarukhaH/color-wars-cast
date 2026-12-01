import { beforeEach, describe, expect, it, vi } from "vitest";

const { end, startObservation, propagateAttributes } = vi.hoisted(() => {
  const end = vi.fn();
  return {
    end,
    startObservation: vi.fn(() => ({ end })),
    propagateAttributes: vi.fn((_attrs: unknown, fn: () => void) => fn()),
  };
});
vi.mock("@langfuse/tracing", () => ({ startObservation, propagateAttributes }));
const configured = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/langfuse", () => ({
  isLangfuseConfigured: () => configured(),
  traceParent: async (id: string) => ({
    traceId: id,
    spanId: "s",
    traceFlags: 1,
  }),
}));

import { traceLine } from "@/lib/cast/trace";
import type { TracedLine } from "@/lib/live/report";

const line = {
  broadcastId: "b1",
  gameId: "g1",
  line: 2,
  kind: "play",
  energy: "HUGE",
  update: "told",
  transcript: "said",
  usage: {},
  sentAt: "2026-01-01T00:00:00.000Z",
  firstAudioAt: "2026-01-01T00:00:01.000Z",
  endedAt: "2026-01-01T00:00:03.000Z",
  latencyMs: 1000,
  audioSeconds: 2,
  model: "gemini-3.8-live",
  voice: "Puck",
  persona: "Dash",
  tokens: { input: 1, output: 2, total: 3 },
  cost: { input: 0.1, output: 0.2, total: 0.3 },
} as unknown as TracedLine;

beforeEach(() => vi.clearAllMocks());

describe("traceLine", () => {
  it("sends nothing without keys", async () => {
    configured.mockReturnValue(false);
    await traceLine(line);
    expect(startObservation).not.toHaveBeenCalled();
  });

  it("sends one commentary-line generation in the broadcast's session", async () => {
    configured.mockReturnValue(true);
    await traceLine(line);
    expect(propagateAttributes).toHaveBeenCalledWith(
      { sessionId: "b1", traceName: "broadcast" },
      expect.any(Function),
    );
    const [name, body, opts] = startObservation.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(name).toBe("commentary-line");
    expect(opts.asType).toBe("generation");
    expect(body.costDetails).toBe(line.cost);
    expect(body.usageDetails).toBe(line.tokens);
    expect(end).toHaveBeenCalledWith(new Date(line.endedAt));
  });
});
