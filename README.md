# MK Mana Points

Mana points for Foundry VTT v14 and D&D 5e 2024, using the Mana tables from the fan-made *Warcraft Heroes Handbook v2.1*. Characters get blue Mana and Pact Mana bars below Hit Points on the default D&D5e and Tidy 5e character sheets.

Requires **Foundry VTT 14.367 or later in v14**, **D&D5e 6.0.6 or later**, and the system’s **Modern** rules setting. Compatibility has been checked against **D&D5e 6.0.6 and 6.1.1**. The system version range has no upper limit, allowing newer releases to load.

Install through **Add-on Modules → Install Module**, using this manifest URL.

```text
https://github.com/fchrysoulas/mk-mana-points/releases/latest/download/module.json
```

For manual installation, extract the release ZIP into `Data/modules/mk-mana-points/`, so that `module.json` sits directly inside that folder.

Enable **MK Mana Points** in the world’s **Manage Modules** dialog. As GM, open a linked player character’s sheet after a Long Rest and choose **Enable Mana** from the sheet’s header menu. The character needs a class with Spellcasting or Pact Magic.

Cast spells from their normal spellbook entries. The casting dialog shows the available Mana prices, casting levels, and any separate Pact Mana option. The sheet bars update as resources are spent and recovered.

| Spell level | Mana cost |
|---:|---:|
| 1 | 1 |
| 2 | 3 |
| 3 | 5 |
| 4 | 7 |
| 5 | 9 |
| 6 | 11 |
| 7 | 13 |
| 8 | 15 |
| 9 | 17 |

Ordinary Mana uses the handbook’s full-caster and half-caster pools. A level 5 full caster has 16 Mana. A level 5 half caster has 5 Mana. Spell preparation and available casting levels follow the character’s 2024 class progression. Each eligible spell level from 6 to 9 has a separate one-use allowance per Long Rest.

The 2024 compatibility adaptations give level 1 half casters 2 Mana. A third caster uses the full table at its effective single-class casting level. Characters with multiple ordinary Spellcasting classes use the full table at their combined 2024 casting level. This table change can reduce the pool when a high-level half caster takes a second Spellcasting class.

Pact Mana is a separate balance derived from native Pact Magic slots. Each Pact cast spends one Pact slot’s worth of Mana and uses that slot’s casting level. A level 5 Warlock has 10 Pact Mana and pays 5 per cast. A level 9 Warlock has 18 and pays 9. Short and Long Rests restore Pact Mana through the native system. Magical Cunning, Eldritch Smite, and Pact slot recovery use that same native balance. Mystic Arcanum uses its own casting feature.

Ordinary Mana refills on a completed Long Rest. The GM can refund recorded Mana casts and record supported slot-spending features through the **Mana** header menu. Apply recovery features’ original timing, frequency, and spell-level budgets. Pact Mana chat cards use the system’s consumption and refund controls. The table tracks the 2024 limit on spending slots to cast spells each turn.

When upgrading from **Warcraft Mana** (`wow-mana`), disable the old module and enable **MK Mana Points**. Existing character flags and Pact chat cards are recognized automatically. Existing character ledgers continue in their original storage namespace. New characters use `mk-mana-points`. Characters still using earlier Mana prices switch to the handbook tables at their next completed Long Rest.

Local checks use the official D&D5e 6.0.6 and 6.1.1 code for progression, casting dialogs, consumption, recovery, and refunds. The casting dialog retains an affordable Mana level when its native slot row is empty, with the preview and upcasting synchronized. Saved-data and blue-bar layout checks also passed. Live-world testing remains in progress. Temporary slot creation and conversions such as Sorcerer Font of Magic require their own Mana rules. Use native casting for those builds.

This is an unofficial homebrew adaptation. The handbook supplies the Mana tables. The compatibility choices above extend those tables to 2024 class progression. [Warcraft Heroes Handbook Mana](https://www.gmbinder.com/share/-LFhhtssjN-teWCOregn#variant-rule-mana) · [D&D 2024 multiclass rules](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character#Spellcasting)
