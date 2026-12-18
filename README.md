# Lantern Duel — Festival Card Battle

[![rank](https://make.fun/badge/best-card-game-20261218-0000/nguyenhuong74/lantern-duel-card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000) [![reward](https://make.fun/badge/best-card-game-20261218-0000/nguyenhuong74/lantern-duel-card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)


[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original 1v1 card battler under festival lanterns. You and the Rival Keeper
start with 30 HP, a 20-card deck and 3 energy per turn. Cards come in four
original suits — Lantern, Wave, Bamboo, Coin — and strike, shield, heal,
draw, grant energy or double your next blow. First keeper to dim the rival
to 0 HP wins the night.

## Play

Serve the static game folder and open it in a desktop browser (fully offline,
no network calls):

```sh
node serve.ts        # http://localhost:8080
```

Controls: click/tap a card to play it, keys 1–7 play a card, Enter or the
END TURN button ends your turn. The rival AI heals when hurt, shields when
exposed and otherwise strikes hard.

Screenshot staging: `?shot=start|play|win|lose&seed=1`.

## Entry

`main.ts` (Node 22+, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library, unchanged from the starter.
