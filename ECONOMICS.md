# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: the two broadcasts below, played on my local app against the live Gemini API. Each line's cost is the `cost_usd` in the `[ai_calls]` server log. It uses the same prices (`lib/ai/pricing.ts`) that `traceLine()` sends to Langfuse as `costDetails`, so it should match the trace's total cost.
Langfuse session (broadcast) ids: Puck `dfc4e9a5-5762-4c9d-93eb-f9f2fdeeac6c`, Charon `7fc156b3-3c02-4f6f-a041-822a75ebb49a`.
Game: `r01-s01` (red Bot 4 vs blue Bot 1, 1,160 turns). Voice: Puck (run A) and Charon (run B). Persona: Nova (the same in both runs).

Numbers below are for run A (Puck), the more expensive run, so my price is on the safe side.

| Number                                 | Value   | Where I found it                                               |
| -------------------------------------- | ------- | -------------------------------------------------------------- |
| Lines in the broadcast                 | 19      | Count of `[ai_calls]` lines with `"feature":"live"`            |
| Cost per line (average)                | $0.0103 | $0.19595 / 19 lines                                            |
| Cost per game (one 2-minute broadcast) | $0.196  | Sum of the 19 lines' `cost_usd` ($0.19595)                     |
| Latency (update to first audio, avg)   | 833 ms  | Average `latency_ms` over the 19 lines                         |
| Audio seconds per game                 | 154.7 s | Sum of `audioSeconds` sent to `recordUsage()` for the 19 lines |
| Cost per viewer-hour                   | $5.88   | $0.19595 x (60 / 2 game minutes) = $5.88                       |

Which part costs the most: input. The game used 70,530 input tokens but only 3,986 output tokens. Even if every output token were priced as audio out ($12 per million), output would be at most $0.048 of the $0.196, so input is at least 75% of the cost. The model hears its own past audio again on every line, so each line costs more than the one before (the first line of an earlier test cost $0.0052, the average over a full game is $0.0103).

## 2. Two voices or two personas

I compared: Puck and Charon, with the same persona (Nova), on the same game (`r01-s01`).

|                               | Option A: Puck                          | Option B: Charon                                   |
| ----------------------------- | --------------------------------------- | -------------------------------------------------- |
| Cost per game                 | $0.196                                  | $0.169                                             |
| Cost per line                 | $0.0103                                 | $0.0099                                            |
| Audio seconds per game        | 154.7                                   | 148.6                                              |
| Latency (average)             | 833 ms                                  | 915 ms                                             |
| Lines in the broadcast        | 19                                      | 17                                                 |
| Which sounded better, and why | Puck sounded clearer and more energetic | Charon was less clear and less energetic than Puck |

Which is cheaper? Charon is cheaper by $0.027 a game (about 14%). Most of the gap is that Charon said 2 fewer lines and 6 fewer seconds of audio, so it also re-heard less audio. The cost per line is almost the same ($0.0103 vs $0.0099), so the voice itself does not change the price. Which is better? Puck, because it sounded clearer and more energetic. Is the better one worth its cost? Yes: the 14% gap is under 3 cents a game, so I would choose the voice that sounds better, not the cheaper one. This is one run of each, so some of the gap could be chance.

## 3. My price

Model (pick one): **per viewer** (pay per game).

|                                            | Value                |
| ------------------------------------------ | -------------------- |
| Price                                      | $0.99 per game       |
| Cost to serve that unit                    | $0.196 (Puck, worst) |
| Gross margin = (price - cost) / price      | 80.2%                |
| Gross margin with Charon ($0.169 per game) | 82.9%                |

How I worked out the cost of one unit: one game is one broadcast with one live session, so it costs $0.196 (Puck). A viewer who watches 3 games an hour costs about $0.59, and 30 games an hour (a viewer-hour from section 1 at 2 minutes per game) costs $5.88. Pay per game keeps the price tied to what each viewer uses, so a heavy viewer pays more.

Why a customer would pay this price: under a dollar for a full live-commentated game is an easy impulse buy, and the viewer pays only for games they actually watch.

How I show it to the audience (pricing-page text): "Every game comes with a live voice that calls the action as it happens. $0.99 a game, no subscription, pay only for the games you watch."

## 4. One residual risk

The cost per game is not fixed. Input tokens grow through the broadcast because the model re-hears its own earlier audio, so a longer game or a chattier persona costs more than my test game. I measured only one 2-minute game, so games with more lines (or viewers who replay and seek a lot, which opens new sessions) could push the cost above $0.99 and erase the margin. What I would do: measure the longest games in the set before launch, cap the lines per game, and watch the cost per game in Langfuse so a price change can be made before it loses money.
