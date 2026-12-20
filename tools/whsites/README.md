# Wormhole Site Guide: raw data

The **Sleeper sites** tab of the wormhole reference (utility tab, `app/whref.js`) shows the sleeper line-ups, triggers,
blue loot and gas/ore values of every wormhole site. All of it comes from a public community Google sheet:

- **Wormhole Site Guide** — <https://docs.google.com/spreadsheets/d/e/2PACX-1vSaCHnBRDw8Ki6nuamMzQv3InN978Zh7F6RcwlYdJHnlQkDrrdz5zrG3Of_8eoyxeqJimMHt9-7GjLn/pubhtml>
- Original guide by **Rykki Atruin**, modified by **Karr**, kept up to date by **Grubu Niminenson** (EVE Online characters).
  The sheet asks for corrections by in-game mail to Grubu Niminenson.

Cat's Eye credits the sheet and links to it at the top and bottom of the tab, in all seven languages. Corrections to the
data belong in the sheet, not here: a later `--fetch` would overwrite them.

## Files

| Path | What it is |
| --- | --- |
| `raw/*.csv` | Every tab of the sheet as published (CSV), the hidden calculation tabs included: C1–C6, Gas, Ore, Drifter, Avenger, Calculations, SleeperData, MissileData, MarketData, GasOreData, RefineData, Update. |
| `../build_whsites.py` | Turns the raw tabs into `data/whsites.js`. The header comment describes the output format. |
| `../../data/whsites.js` | What the app loads (`WC_WHSITES`): only what the sheet shows a player. |

## Refresh

```bash
python3 tools/build_whsites.py --fetch
```

`--fetch` downloads the 17 tabs again into `raw/`, then rebuilds `data/whsites.js`. Without it the builder reads the
CSV files already here. Check the diff (site counts, a few loot values) before committing; the Update tab carries the
sheet's own last-update date, which the app shows as "sheet as of".

Last downloaded: 2026-12-20 (the sheet says it was updated 2026-12-20).
