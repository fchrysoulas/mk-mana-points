# MK Mana Points

Mana points for Foundry VTT v14 and D&D 5e 2024, using the Mana tables from the fan-made *Warcraft Heroes Handbook v2.1*. Characters get blue Mana and Pact Mana bars below Hit Points on the default D&D5e and Tidy 5e character sheets.

Requires **Foundry VTT 14.367 or later in v14**, **D&D5e 6.0.6 or later**, and the system’s **Modern** rules setting. Compatibility has been checked against **D&D5e 6.0.6 and 6.1.1**. The system version range has no upper limit, allowing newer releases to load.

Install through **Add-on Modules → Install Module**, using this manifest URL.

```text
https://github.com/fchrysoulas/mk-mana-points/releases/latest/download/module.json
```

For manual installation, extract the release ZIP into `Data/modules/mk-mana-points/`, so that `module.json` sits directly inside that folder.

Enable **MK Mana Points** in the world’s **Manage Modules** dialog. As GM, open a linked player character’s sheet after a Long Rest and choose **Enable Mana** from the sheet’s header menu. The character needs a class with Spellcasting or Pact Magic.

Cast spells from their normal spellbook entries. On Mana-enabled characters, spells preview and resolve at their printed level. The dialog shows the cost and offers **Pay with** when ordinary and Pact Mana are both available. Ordinary Mana uses the spell's base price. The sheet bars update as resources are spent and recovered.

Character owners and GMs can click the **pencil button beside either blue bar** to set its current balance from zero to the displayed maximum. Ordinary Mana accepts whole points. Pact Mana accepts one Pact slot’s worth of points at a time, keeping native Warlock features and recovery synchronized. Click **Save** to apply the value or **Cancel** to close the editor. High-level spell allowances use their own ledger. A completed Long Rest clears ordinary manual adjustments and refills Mana.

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

Pact Mana is a separate balance derived from native Pact Magic slots. Each Pact cast spends one Pact slot’s worth of Mana. A level 5 Warlock with 10 Pact Mana pays 5 to cast a level 1 spell at level 1. A level 9 Warlock has 18 and pays 9 per cast. Short and Long Rests restore Pact Mana through the native system. Magical Cunning, Eldritch Smite, and Pact slot recovery use that same native balance. Mystic Arcanum uses its own casting feature.

Ordinary Mana refills on a completed Long Rest. The GM can refund recorded Mana casts and record supported slot-spending features through the **Mana** header menu. Apply recovery features’ original timing, frequency, and spell-level budgets. Pact Mana chat cards use the system’s consumption and refund controls. The table tracks the 2024 limit on spending slots to cast spells each turn.

When upgrading from **Warcraft Mana** (`wow-mana`), disable the old module and enable **MK Mana Points**. Existing character flags and Pact chat cards are recognized automatically. Existing character ledgers continue in their original storage namespace. New characters use `mk-mana-points`. Characters still using earlier Mana prices switch to the handbook tables at their next completed Long Rest.

An eligible spell can be paid for with ordinary Mana even when its native slot row is empty. Character-level bonus dice come from the spell's configuration or the table's roll. Temporary slot creation and conversions such as Sorcerer Font of Magic require their own Mana rules. Use native casting for those builds.

This is an unofficial homebrew adaptation. The handbook supplies the Mana tables. The compatibility choices above extend those tables to 2024 class progression. [Warcraft Heroes Handbook Mana](https://www.gmbinder.com/share/-LFhhtssjN-teWCOregn#variant-rule-mana) · [D&D 2024 multiclass rules](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character#Spellcasting)
