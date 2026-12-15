# When the Mountain Calls — The ASCII Roguelike

An original browser ASCII roguelike. One adventurer (`@`) crosses a
seeded mountain pass of **nine connected regions**, one keyboard turn at
a time. Each seed sets exactly one quest — recover the Sun Relic, break
the Pass Curse, or drive out the Hollow Beast — with a **true clue**
carved at the gate. Gear found in the pass opens the way: rope for
chasms `~`, a storm lantern for dark hollows `:`, crampons for ice `=`,
plus a sword, shield, herbs and throwing stones. Finish the quest and
the pass **changes behind you** — rockfall, floodwater, fresh beasts —
so the walk home is a second, harder journey. Death ends the run and
the outcome is reported.

## The tactical choice in an ordinary encounter

Every beast telegraphs its next move: the square it will strike is
marked. A pass wolf crouches to lunge down a line, a storm sprite
crackles before it zaps, a scree golem's hide shrugs off blows until
you shove it into rock and crack it. So an ordinary encounter is a real
choice: sidestep and let it whiff, **shove (X)** it onto scree `%`, ice
or into a chasm, spend a **stone (F)** to spoil its windup, **wait** to
bait it, or trade blows from high ground `^` for +1 damage.

## Controls

Arrows/WASD move and bump-attack · X shove · F throw stone · Space
wait/bait · E quest & shrines · Q eat herb · R restart seed. Add
`?seed=N` for a specific pass. Original ASCII art and code, no external
assets (nothing to credit but the entrant), plays fully offline.

## Run it

Serve `game/` with any static server (`node serve.ts`), or hand in with
`node main.ts` (`MAKEFUN_OUTPUT_DIR=out node main.ts` locally), which
copies `game/` and `screenshots/` out and writes `dossier.json` with
the vendored make.fun library. Screenshot poses:
`?shot=encounter|return|end`.

MIT licensed. Built for the make.fun ASCII roguelike bounty ($8).

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/HU123456-pro/mountain-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/HU123456-pro/mountain-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
