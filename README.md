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

**+ Custom die** saves any whole number of sides from 2 to 1,000,000 to the tray. Choose a shortcut or type a number, then select **Add to tray**. Click the × beside a custom die to remove its shortcut. Your shortcuts are saved in the current browser, separate from exported profiles.

| Formula | Result |
| --- | --- |
| `1d20 + 7` | Check with a +7 bonus |
| `2d6 + 1d4 - 1` | Mixed dice and a penalty |
| `4d6kh3` | Highest three of four dice |
| `2d20kl1` | Lowest of two d20s |
| `d%` | Percentile roll from 1 to 100 |
| `2d30 + d41` | Two 30-sided dice and one 41-sided die |

Advantage and disadvantage apply to rolls with one eligible d20. The limit is 200 dice per formula, 100 units and 10 attacks per unit.

## Implementation

The engine buffers 32-bit samples from Web Crypto and uses rejection sampling to avoid modulo bias. A missing random source stops the roll. Each result is computed before the animation. The renderer projects numbered 3D polyhedra onto a canvas and shows up to six dice. The full breakdown remains available. Choose Full, Fast or Instant in Settings.

Each animated throw varies its trajectory, spin axis, impact timing, rebound height and resting angle. Visual variation uses a separate random source. Every die from d2 through d100 has one numbered face per possible outcome. Above d100, a reusable jewel displays the exact roll.

Both `d100` and `d%` show one 100-faced die by default. To see two d10s instead, enable the percentile option under **Settings**. Switching the display preserves the result and roll history.

## Fairness checks

Open **Settings → Run roll fairness checks** or visit the [check page](https://natejball.github.io/dnd-dice-roller/fairness.html). The default test samples every size from d2 through d100. The quick test covers ten sizes. Both include d20 advantage and disadvantage and run in a separate tab. See the [full d2–d100 results](tests/d2-d100-results.md) and [original quick test](tests/fairness-results.md).

Run `node --test tests/*.test.js` on Node 22 or later for the engine, statistics and animation tests. For an optional browser smoke test with Chrome and Playwright installed, run `node tests/browser.cjs`.

The public [GitHub Pages build](https://natejball.github.io/dnd-dice-roller/) serves static files. Keep private campaign material in local profiles and backups.

Line icons include work from [Lucide](https://lucide.dev). See [license](assets/lucide-LICENSE.txt).
