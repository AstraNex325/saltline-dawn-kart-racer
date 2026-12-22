# SALTLINE DAWN: race the fish carts over Saltmarsh Quay and beat the tide before it drowns the causeway

![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/AstraNex325/saltline-dawn-kart-racer/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/AstraNex325/saltline-dawn-kart-racer/reward.svg)

An entry for the [make.fun](https://make.fun) best kart racer game bounty:
https://make.fun/c/best-kart-racer-game-20261222-1600

Every dawn at Saltmarsh Quay, eight fish-cart drivers race the morning catch
from the boats to the fish market before the auction bell — three laps of the
harbour loop. The tide is the disaster: the mudflat causeway shortcut is dry
and fast on lap 1, awash and slippery on lap 2, and drowned shut on lap 3, so
every lap prices a choice between the flooding causeway (short, but grip loss,
spray, freshness loss, possible stall) and the high quay road (long, safe).

Interlocked systems, each in its own source file under `game/src/`:

- `tideTable` — tide height per lap, causeway states dry/awash/drowned, flood line
- `causewayChoice` — the fork priced on screen: seconds saved vs grip/freshness/stall risk
- `catchFreshness` — your fish cargo loses freshness with time, bumps and seawater; ice restores it; the auction price depends on it
- `kartDamage` — tire wear on wet stone, engine heat from boosting; pit stop at the market arch
- `itemPickups` — ice bucket, tailwind sail boost, gull flock, dropped net
- `rivalDrivers` — seven AI fish-cart drivers with names, lines and honest capped rubber-banding
- `refitCatalog` — between dawns spend earnings: rain tires, wading exhaust, light frame, insulated box
- `seasonLog` — seven dawns, tide shifts 37 minutes later each dawn, standings, earnings ledger
- `raceDebrief` + `raceRecorder` — finish report with place, best lap, freshness grade, price earned, tide margin and lap splits

## Play

Static files, no build step, no network. Serve the folder and open the game:

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: arrow keys / WASD drive and steer, Shift drifts (release for a
drift boost), Space uses your item, P pits at the market arch, Enter advances
from the debrief to the season log and the next dawn, 1–4 buy refits there.
Mouse: hold left/right half to steer, click the item panel to use an item,
click refit cards to buy. Season progress persists in localStorage.
Sound is synthesized WebAudio (engine hum, gulls, the auction bell).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library in `vendor/makefun-game.ts`.

MIT licensed; see `LICENSE`.
