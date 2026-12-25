# Realm Dice · NPC and encounter preparation

Use this guide when a DM asks for profiles, combatants, encounters or a roller import. The app runs at [Realm Dice](https://natejball.github.io/dnd-dice-roller/). This repository and the deployed files are public. Keep private stat blocks, names, notes, backups, downloads and generated prep files outside the repository. Do not commit player or campaign data. Changes to the app are a separate task from preparing data.

## Deliver one ready-to-use file

1. Confirm the requested units, approved source versions, quantities and encounter state. Read the actual sources. Preserve explicit homebrew. Flag missing values or conflicting versions. Do not invent mechanics or declare proposed encounters played.
2. Prepare a UTF-8 file ending in `.realm-prep.json`. Use the example below and the current source in [profiles.js](profiles.js), [prep.js](prep.js), [combat.js](combat.js) and [encounters.js](encounters.js). Use a faction or other DM-chosen folder for actual NPCs. Reserve **Testing Profiles** for generic examples.
3. Validate with `node tests/check-prep.cjs "path/to/file.realm-prep.json"`. Optionally pass a current private profile export or combat backup as the second path to check existing references. Run checks locally. Do not put private files in the project or in a hosted validator.
4. Compare the normalized fields against each source. Check hits, dice, critical rules, riders, saves, counts and slots. Test a representative copy in a disposable browser context, then check isolation after a reload.
5. Deliver the file privately. Both **Encounters → Import** and **Profiles → Import** accept this format. If asked to install it and you have access to the intended browser, take a backup first, import once and verify the result. Otherwise give the single import step and say exactly what was verified. An uploaded file or a successful test in a separate browser does not change the DM's browser.

## File contract

A file may contain profiles, encounters or both. Each group identifies its profile by **folder and name**. Matching ignores case and outer whitespace. Include every needed profile once for a self-contained file. Omit its definition only when deliberately referencing a verified existing profile. Identical templates are reused. Different stats, ambiguous matches and duplicate encounter names stop the import before additions. Preserve existing combat progress. Make a new version only when requested.

- One NPC template holds `name`, `folder`, `role`, `avatar`, `ac`, `hp` (maximum), `proficiency`, `initiative` (null uses Dexterity), `scores`, `saves`, `skills`, `slots`, `rolls` and `notes`. Scores and save proficiency flags use STR, DEX, CON, INT, WIS, CHA order. Skills use the 18 entries of `Profiles.skills` with 0, 1 or 2 for none, proficiency or expertise. Use custom dice rolls for exceptional bonuses. Zero slots across all nine levels means untracked casting. Level 0 is a cantrip. Level 1–9 spells spend a slot per caster, including ray spells.
- Use the printed total `hit` and full damage `formula` when available. Only use `hitStat`, `stat` or `dcStat` when the corresponding figure excludes the linked bonus. A linked DC uses 8 + ability modifier + proficiency + adjustment. A linked attack adds proficiency unless `proficient` is false. Keep damage types separate. Extras support `normal`, `once`, `crit`, `miss`, with `double:false` for a component that does not double. Save outcomes use `full`, `half` or `none` per component. Use `detail` for reach, area, recharge, conditions or other manual rules.
- Supported action kinds are `attack`, `save`, `auto`, `heal`, `temp`, `roll` and `combo`. Mixed multiattacks use `steps` with unique attack names and counts. Each listed spell strike in a combo costs one slot. A repeated attack uses `repeat`, with optional `upRepeat` for extra rays or `scale` on a component for extra damage per slot.
- Use one group per template and quantity. Split out named or wounded individuals with `count:1`, `alias`, `hp` (current), `max`, `temp`, `notes` and `conditions` such as `[{"name":"Prone","rounds":1}]`. Each gets its own resources. Omit rounds for indefinite effects. Durations count down only on advancing a round. The DM applies mechanical effects. Use up to 100 per group and 500 per encounter.
- Features use `kind` of `environ` or `other`. Include a name, notes, and optionally a formula with `effect` of `roll`, `auto` or `save`. Saves need ability, DC and success behavior. The first encounter opens at round one with fresh slots. Use a full backup to resume already-spent resources.
- Version 2 exports are profile lists. Version 3 backups contain the workspace and append independent copies on import. Use the prep format for new content.

## Working example · fictional training encounter

```json
{
  "format": "realm-dice-prep-v1",
  "profiles": [
    {
      "name": "Watch mage",
      "folder": "Testing Profiles",
      "role": "Example caster",
      "avatar": "mage",
      "ac": 15,
      "hp": 44,
      "proficiency": 3,
      "initiative": 2,
      "scores": [10,14,12,18,12,10],
      "saves": [false,false,false,true,true,false],
      "slots": [4,3,2,0,0,0,0,0,0],
      "rolls": [
        { "key": "initiative" },
        {
          "name": "Staff",
          "kind": "attack",
          "origin": "Melee weapon",
          "hit": 3,
          "formula": "1d6",
          "type": "Bludgeoning",
          "extra": [
            {
              "formula": "1d4",
              "type": "Cold"
            }
          ]
        },
        { "name": "Ember ray", "kind": "attack", "origin": "Ranged spell", "hit": 7, "level": 0, "formula": "2d10", "type": "Fire" },
        { "name": "Frost burst", "kind": "save", "origin": "Spell", "level": 2, "save": "DEX", "dc": 15, "onSave": "half", "formula": "3d8", "type": "Cold", "scale": "1d8" }
      ]
    }
  ],
  "encounters": [
    {
      "name": "Training yard",
      "groups": [
        { "name": "Watch mage", "folder": "Testing Profiles", "count": 2 }
      ],
      "features": [
        { "kind": "environ", "name": "Loose stone", "effect": "save", "save": "DEX", "dc": 12, "onSave": "none", "formula": "1d6", "type": "Bludgeoning", "notes": "When a creature crosses the broken stairs." },
        { "kind": "other", "name": "Bell", "notes": "Ring at the end of round 2." }
      ]
    }
  ]
}
```

## For app changes

Keep the importer, validation command, this example and browser UI consistent. Run `node --test tests/*.test.js` and the Chrome suites listed in README.md. Use synthetic fixtures only.
