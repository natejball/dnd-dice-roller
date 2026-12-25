# Realm Dice

A local D&D roller for running encounters. Open `index.html` in Chrome or Edge. Keep the files together. There is no build step, account, network dependency, or server to start.

## NPC and encounter imports

Use **Profiles → Import** or **Encounters → Import** for a prepared `.realm-prep.json` file. The first new encounter opens automatically. The app reuses matching profiles by folder and name. Conflicts, missing references and duplicate encounter names stop the import before changes. See [AGENTS.md](AGENTS.md) for the file contract, an example and the local validation command.

The default Dungeon Master, Infantry and optional Seren Ashvale examples belong to **Testing Profiles**. Existing edited or intentionally filed templates keep their current folder.

## DM encounters

Open **Encounters → Try sample encounter** to run The Burning Bridge. It includes three independent infantry, a level 18 spellblade, a hazard with a saving throw and a rollable alarm bell. The sample uses generic profiles. Your campaign data stays in browser storage.

1. Use **Encounters → New** to create a fight. Set **Copies** and choose a profile. Repeat **Add NPCs** for other units or another wave. For a single formation, set **Units** on the roller and press **Track**.
2. Select a name to roll for one NPC. Use **+** beside matching units to include specific allies, or **Group** for up to 100 matching NPCs with positive or unknown HP. The selected count clears the group when pressed. Open a result to see the individual names and rolls.
3. The heart opens one NPC's tracker. Give it a name, notes, maximum HP override, current HP, temporary HP and conditions. Enter an amount and choose **Damage** or **Heal**, then **Save changes**. Damage uses temporary HP first. A result can also apply damage, healing or temporary HP to a chosen NPC. Adjust the amount for that target before confirming.
4. Use the profile pencil to configure maximum spell slots at each level. All zeros leaves casting untracked. A leveled spell spends one slot per selected caster, even for multiple rays. A mixed attack using leveled spells spends one per listed spell strike. **•••** allows upcasting or free casting. The whole group must have enough slots. Rerolling a history result never spends a second slot. The heart lets you spend or restore slots manually.
5. Use **Round** to advance. Timed conditions lose one round and expire at zero. A blank duration lasts until removed. Apply mechanical effects such as advantage manually. The curved arrow undoes recent encounter changes in this tab, including slot use and expired conditions. Profile edits and reloads clear undo history.
6. Under **Environs & other**, add notes, hazards and events. Click a name to read or edit its notes and mark it used. Click its die to roll. **Dice tray** switches the history panel to the free roller.

Closing an encounter preserves its state. Switch through **Encounters** or use the copy icon for a fresh fight. Copies share profile templates but have independent NPCs. The pencil edits the shared template across encounters. The heart changes only the individual NPC. Lowering HP or slot limits can clamp existing values.

**Encounters → Backup** downloads every profile, folder and encounter, including individual resources. **Encounters → Import** with a full backup adds independent copies to the existing library. Keep these files private. Use one active editing tab and back up before changing devices or browsers. History, group selections and undo are temporary.

## Quick rolls

1. Open **Profiles** or press `/`. Search by name or role, then press Enter to select the first match. **Infantry** is a generic example you can edit or duplicate.
2. Set **Units** and optionally **Target AC**. The roller remembers each profile's unit count while the page is open. The current target AC stays in place when you switch attackers.
3. Choose **Normal**, **Advantage**, or **Disadvantage**. Click an attack once for fresh attack and damage rolls per strike. Natural 1s miss. Critical hits land automatically and double eligible dice, adding flat modifiers once.
4. Select a result or an entry in **Roll History** for a numbered breakdown. With an AC, misses only contribute explicit miss effects. Without AC, totals assume unresolved attacks land. Set AC to determine which strike triggers first-hit damage.
5. Use the circular arrow beside a history entry to roll again with the original settings.

## Profiles

Use **Profiles → Folders** to create or rename a folder and move profiles in bulk. Removing a folder leaves its profiles unfiled. You can also type a folder name in the profile editor. Search matches profile names, folders, roles and action names. While running a fight, selecting a profile adds new NPCs to the current encounter.

Open **Profiles → Seren Ashvale → Try NPC** to add an editable level 18 spellblade to this browser. Try **Twinblade assault** against AC 18 for two sword strikes and one dagger strike. Each sword crits on 19–20. Only the dagger's poison changes on a successful Constitution save. The **Spells** tab filters the action list to spell effects, cantrips and leveled spells.

Use the pencil to edit a profile or **+** to add an action. Blank initiative uses Dexterity. Skills support proficiency and expertise.

| Action | Setup |
| --- | --- |
| Attack | Enter a fixed to-hit bonus, including zero, or select an ability, proficiency and adjustment. Extra to-hit dice such as `+1d4` only affect the attack. |
| Multiattack | Choose named attacks from this profile in order. Each count replaces the selected attack's normal repeat count. Use unique names. |
| Saving throw | Choose the target ability and a fixed DC, or use 8 + proficiency + an ability modifier + an adjustment. An attack can also include a save. |
| Automatic damage | Roll damage without an attack or save. Set rolls per unit for multiple hits. |
| Healing or temporary HP | Use a formula or a fixed amount. These bypass target damage defenses. |
| Dice roll | Save a free-form dice expression with optional half total. |

Each damage component has its own dice or fixed amount, damage type, modifier, critical rule, slot scaling and save outcome. Choose a standard type or enter a custom one. Additional attack components can apply on every hit, the first hit of that attack per unit, a critical hit or a miss. Critical-only extras roll once. First-hit tracking resets each time you click.

### Options for one roll

Use **•••** next to an action to preview the math, toggle additional components, adjust attack or base damage, choose a spell slot, override critical hits and set resistance, vulnerability or immunity by type. These choices persist for rerolls of that entry. A fresh click uses the profile defaults.

Saving throws show **failed / successful** damage by default. Enter one save total or roll a fresh save with its own bonus and advantage setting for each applicable strike. Within each strike, amounts marked for half damage are grouped by type and rounded down. Defenses apply to each type after the save. Resistance rounds down again. A batch uses one AC and one set of target settings. For an area effect with several targets, roll once and use the breakdown for each target. Quick rolls outside encounters do not consume resources.

Profiles and animation speed live in browser storage. History resets on reload. **Profiles → Export all** saves version 2 JSON. The editor can export one profile. Version 1 profiles still load. Standard profile exports and full backups add independent copies when reimported. Prep files reuse existing matches. Export before switching devices, browsers, file locations, or hosting origins. Keep personal exports out of the repository.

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

Advantage and disadvantage apply to rolls with one eligible d20. Limits are 200 dice per formula, 200 combined damage dice per strike before critical hits, 100 units and 10 base strikes per unit. Higher slots can add strikes up to 1,000 rolls per batch.

## Implementation

The engine buffers 32-bit samples from Web Crypto and uses rejection sampling to avoid modulo bias. A missing random source stops the roll. Each result is computed before the animation. The renderer projects numbered 3D polyhedra onto a canvas and shows up to six dice. The full breakdown remains available. Choose Full, Fast or Instant in Settings.

Each animated throw varies its trajectory, spin axis, impact timing, rebound height and resting angle. Visual variation uses a separate random source. Every die from d2 through d100 has one numbered face per possible outcome. Above d100, a reusable jewel displays the exact roll.

Both `d100` and `d%` show one 100-faced die by default. To see two d10s instead, enable the percentile option under **Settings**. Switching the display preserves the result and roll history.

## Fairness checks

Open **Settings → Run roll fairness checks** or visit the [check page](https://natejball.github.io/dnd-dice-roller/fairness.html). The default test samples every size from d2 through d100. The quick test covers ten sizes. Both include d20 advantage and disadvantage and run in a separate tab. See the [full d2–d100 results](tests/d2-d100-results.md) and [original quick test](tests/fairness-results.md).

Run `node --test tests/*.test.js` on Node 22 or later for the engine, statistics, combat and animation tests. With Chrome and Playwright installed, run `node tests/browser.cjs`, `node tests/profiles.cjs`, `node tests/encounters.cjs` and `node tests/prep.cjs` for the browser workflows.

The public [GitHub Pages build](https://natejball.github.io/dnd-dice-roller/) serves static files. Keep private campaign material in local profiles and backups.

Line icons include work from [Lucide](https://lucide.dev). See [license](assets/lucide-LICENSE.txt).
