# Realm Dice

A local D&D roller for running encounters. Open `index.html` in Chrome or Edge. Keep the files together. There is no build step, account, network dependency, or server to start.

## Run an encounter

1. Open **Profiles** or press `/`. Search by name or role, then press Enter to select the first match. **Infantry** is a generic example you can edit or duplicate.
2. Set **Units** and optionally **Target AC**. The roller remembers each profile's unit count while the page is open. The current target AC stays in place when you switch attackers.
3. Choose **Normal**, **Advantage**, or **Disadvantage**. Click an attack once to roll to hit and damage independently for every strike. Natural 1s miss. Natural 20s hit and double damage dice, adding flat modifiers once.
4. Select the result or an entry in **Roll History** for a numbered breakdown. With an AC, damage totals exclude misses. Without AC, unresolved damage is potential. Apply resistances, cover, and special effects separately.
5. Use the circular arrow beside a history entry to roll again with the original settings.

## Profiles

Use the pencil to change scores, saves, skills, quick rolls and attacks. Set the number of strikes per attack for multiattack. Each attack can have a bonus of zero. Leave initiative blank to use Dexterity. A roll can also display half damage, rounded down.

Profiles and animation speed live in browser storage. History stays in memory and resets on reload. **Profiles → Export all** saves JSON. The download button in the editor exports one profile. Import adds profiles after validating the whole file, so importing a backup twice creates duplicates. Export before switching devices, browsers, file locations, or hosting origins. Keep personal exports out of the repository.

## Dice tray

Pick a die, set quantity and modifier, or type a formula. Click **Roll**, click the 3D die, or press Space with the page focused. The tray is independent of the profile's unit count and AC.

| Formula | Result |
| --- | --- |
| `1d20 + 7` | Check with a +7 bonus |
| `2d6 + 1d4 - 1` | Mixed dice and a penalty |
| `4d6kh3` | Highest three of four dice |
| `2d20kl1` | Lowest of two d20s |
| `d%` | Percentile roll from 1 to 100 |

Advantage and disadvantage apply to rolls with one eligible d20. The limit is 200 dice per formula, 100 units and 10 attacks per unit.

## Implementation

The engine buffers 32-bit samples from Web Crypto and uses rejection sampling to avoid modulo bias. A missing random source stops the roll. Each result is computed before the animation. The renderer projects numbered 3D polyhedra onto a canvas and shows up to six dice, including paired d10s for percentiles. The full breakdown remains available. Choose Full, Fast or Instant in Settings.

Run `node --test tests/roller.test.js` on Node 22 or later for engine checks. For an optional browser smoke test with Chrome and Playwright installed, run `node tests/browser.cjs`.

The static files can be served from a subdirectory. This build is for private use. No deployment workflow is included.

Line icons include work from [Lucide](https://lucide.dev). See [license](assets/lucide-LICENSE.txt).
