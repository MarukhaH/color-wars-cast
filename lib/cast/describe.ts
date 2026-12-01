// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// Plain rules, no AI. Uses only `update` and `state` (the turns played so
// far), so it cannot spoil the result. Only "final" and "postgame" say who won.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** Rotates through `options` by line number, so wording changes line to line. */
const pick = <T>(options: T[], line: number): T =>
  options[((line % options.length) + options.length) % options.length];

const nameOf = (state: LiveState, side: Side) => state[side];
const other = (side: Side): Side => (side === "red" ? "blue" : "red");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function record(s: Standing | null): string {
  return s
    ? `${s.w}-${s.d}-${s.l}, ${s.points} points, rank ${s.rank}`
    : "no record yet";
}

function pregame(update: LiveUpdate, state: LiveState): string {
  const { red, blue } = state;
  const { red: sr, blue: sb } = state.stakes;
  const intro = pick(
    [
      `${red} takes red (${record(sr)}) and ${blue} takes blue (${record(sb)}).`,
      `Tonight it is ${red} in red (${record(sr)}) against ${blue} in blue (${record(sb)}).`,
      `In red, ${red} (${record(sr)}). In blue, ${blue} (${record(sb)}).`,
    ],
    update.line,
  );
  const closer =
    sr && sb
      ? `Just ${Math.abs(sr.points - sb.points)} points separate them in the standings.`
      : "Every point counts in this tournament.";
  return `${intro} ${closer}`;
}

/** The one or two best facts about what changed since the last update. */
function facts(update: LiveUpdate, state: LiveState): string[] {
  const out: string[] = [];
  const { red, blue } = state;
  const line = update.line;
  const leader = update.leadChanges.at(-1);

  if (update.comeback) {
    const { side, behind } = update.comeback;
    out.push(
      pick(
        [
          `Comeback! ${nameOf(state, side)} was ${plural(behind, "square")} behind and now leads.`,
          `${nameOf(state, side)} claws back from ${plural(behind, "square")} down and takes the lead!`,
        ],
        line,
      ),
    );
  } else if (leader) {
    const who = nameOf(state, leader.side);
    const text = pick(
      [
        `${who} takes the lead.`,
        `The lead changes hands: ${who} is in front.`,
        `${who} moves ahead of ${nameOf(state, other(leader.side))}.`,
      ],
      line,
    );
    out.push(
      update.leadChanges.length > 1
        ? `The lead flips ${update.leadChanges.length} times. ${text}`
        : text,
    );
  }

  if (update.swing && out.length < 2) {
    const { side, amount } = update.swing;
    out.push(
      pick(
        [
          `${nameOf(state, side)} moves the gap by ${amount} squares in a few turns.`,
          `A swing of ${amount} squares toward ${nameOf(state, side)}.`,
        ],
        line,
      ),
    );
  }

  if ((update.flipped > 0 || update.bombs > 0) && out.length < 2) {
    const parts = [];
    if (update.flipped > 0)
      parts.push(`${plural(update.flipped, "square")} changed color`);
    if (update.bombs > 0)
      parts.push(plural(update.bombs, "bomb") + " went off");
    out.push(`${parts.join(" and ")}.`);
  }

  if (out.length === 0) {
    const gapNow = state.score.red - state.score.blue;
    const moved =
      update.gained.red !== 0 || update.gained.blue !== 0
        ? pick(
            [
              `${red} added ${update.gained.red} squares and ${blue} added ${update.gained.blue}.`,
              `Lately ${red} gained ${update.gained.red} while ${blue} gained ${update.gained.blue}.`,
              `${blue} picked up ${update.gained.blue} squares to ${red}'s ${update.gained.red}.`,
            ],
            line,
          ) + ` The gap was ${update.gapThen}, now ${gapNow}.`
        : null;
    if (state.stalled) {
      out.push(
        `${nameOf(state, state.stalled.side)} has not added a square in ${state.stalled.turns} turns.`,
      );
    } else if (moved) {
      out.push(moved);
    } else if (state.longestLead) {
      out.push(
        `${nameOf(state, state.longestLead.side)} has led longest, ${state.longestLead.turns} turns.`,
      );
    } else {
      out.push(
        `${state.painted}% of the board is painted and ${plural(state.lastTurn - state.turn, "turn")} remain.`,
      );
    }
    if (
      state.stalled === null &&
      state.momentum.red + state.momentum.blue > 0
    ) {
      out.push(
        `Momentum lately: ${red} ${state.momentum.red}, ${blue} ${state.momentum.blue}.`,
      );
    }
  }
  return out;
}

function ending(update: LiveUpdate, state: LiveState): string {
  const { red, blue } = state;
  const result = state.result;
  const scoreText = `${state.score.red} to ${state.score.blue}`;
  let outcome: string;
  if (result?.winner === "red" || result?.winner === "blue") {
    const winner = nameOf(state, result.winner);
    const loser = nameOf(state, other(result.winner));
    outcome =
      update.kind === "final"
        ? pick(
            [
              `It is over! ${winner} wins against ${loser}, ${scoreText}.`,
              `That is the game: ${winner} beats ${loser}, ${scoreText}.`,
            ],
            update.line,
          )
        : pick(
            [
              `${winner} won over ${loser}, ${scoreText}.`,
              `Wrap-up: ${winner} took it against ${loser}, ${scoreText}.`,
            ],
            update.line,
          );
  } else {
    outcome = `The game is over and ${red} and ${blue} are level, ${scoreText}.`;
  }
  if (update.kind === "postgame") {
    const extra = state.biggestSwing
      ? ` The biggest swing was ${state.biggestSwing.amount} squares for ${nameOf(state, state.biggestSwing.side)}, with ${plural(state.leadChanges, "lead change")} in all.`
      : ` The lead changed ${plural(state.leadChanges, "time")}.`;
    return outcome + extra;
  }
  return outcome;
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  let body: string;
  if (update.kind === "pregame") {
    body = pregame(update, state);
  } else if (update.kind === "final" || update.kind === "postgame") {
    body = ending(update, state);
  } else if (update.kind === "start") {
    body = pick(
      [
        `The game is on! ${state.red} against ${state.blue}.`,
        `And we are underway: ${state.red} in red, ${state.blue} in blue.`,
      ],
      update.line,
    );
  } else {
    body = facts(update, state).join(" ");
  }

  if (
    update.showScore &&
    update.kind !== "final" &&
    update.kind !== "postgame"
  ) {
    body += ` Score now: ${state.red} ${state.score.red}, ${state.blue} ${state.score.blue}.`;
  }
  // Always name both players.
  if (!body.includes(state.red) || !body.includes(state.blue)) {
    body += ` It is ${state.red} against ${state.blue}.`;
  }
  return `${ENERGY_TAGS[update.energy]} ${body}`.replace(/\s+/g, " ").trim();
}
