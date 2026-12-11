# Training Grounds v5 — English UI, Ultimates and pet switching

See the [original Practice Setup redesign plan](PRACTICE_SETUP_PLAN.md) for the team picker and mobile layout proposal.

Routes are `/practice` and `/?preview=board`. Practice settings include a fixture
for each shape. The Match rules panel summarizes the player rules. See
[MATCH_RULES.md](../gameplay/MATCH_RULES.md) for each shape and its reward timing.

## Battle screen

The active pet stands left of the 7×7 board, with one training dummy on the right.
Portraits switch the active pet. Mobile places both fighters above the board.
All player-facing text is English, including settings, tooltips, accessibility
labels, combat messages, number formatting and motion controls.

Inputs remain disabled while actions resolve, but the board, portraits, dummies
and skill artwork keep their original brightness. The practice stylesheet overrides
the global disabled-button opacity; it does not change other screens. Only tiles
being collected fade as part of their removal animation.

The bottom bar contains two compact asset buttons: the regular skill and Ultimate.
Each shows its name, cost, strength and availability. Detailed descriptions are
available through tooltips/accessibility text. Ultimate uses the pet's skill asset
with a gold `ULT` badge and a gold border when ready.

## Regular skills and Ultimates

| Pet | Regular skill (40 mana) | Ultimate (100 team Rage) |
| --- | --- | --- |
| Emberhorn | Fire Breath: 180% ATK to selected target | Inferno Roar: 360% ATK to selected target |
| Coralfin | Healing Wave: restore 12% max HP to all living pets | Tidal Renewal: restore 24% max HP to all living pets |
| Leafwing | Leaf Ward: shield all living pets for 12% max HP | Verdant Aegis: shield all living pets for 24% max HP |

Match three Rage sigils to gain 24 shared Rage, capped at 100. Full Rage is
reserved until the player presses the active pet's Ultimate button. Sword matches
no longer consume Rage or receive the previous ×1.5 boost. Regular skill use and
pet switching preserve Rage. Ultimate consumes exactly 100 Rage, costs no mana,
and can be used in the same turn as a regular skill. A regular skill is still
limited to once per pet per turn; Ultimate does not reset that flag.
Both skill types require the pet to be active; reserve pets cannot cast around
the switch cooldown.

Healing is capped at max HP; shields are capped at 30% max HP. These existing caps
can reduce the actual benefit of a support Ultimate. Damage still uses target DEF:
`floor(ATK × skillPower × 100 / (100 + DEF))`. With the sample Emberhorn, Inferno
Roar deals 468 to Rank I and 292 to Rank III. This is initial playtest tuning.

Ultimate produces a larger casting aura and stronger projectile, while damage
keeps the red Lilita One font, cream outline and leading minus sign. No screen
dimming is used for either regular skills or Ultimates.

## Switching rules

Switching preserves each pet's HP, mana, shield and skill-use flag. It does not
advance the turn. By default, each successful switch starts a **3-turn cooldown
for the whole party**: all other pets are unavailable until three valid board
swaps have fully resolved. Each swap counts once, including all its cascades.
Invalid swaps, hints, skills and Ultimates do not tick the cooldown.

Example: switch on turn 1 → counter 3; complete matching turns 1, 2 and 3 →
counter 2, 1 and 0; switch again from turn 4. Both the former pet and other reserve
pets follow the same wait, so cycling through a third pet cannot bypass it.

The **3-turn switch cooldown** checkbox under the portraits is practice-only.
Turning it off immediately clears the current wait, without resetting the board,
HP, mana, Rage, target or turn. Turning it on again starts counting after the next
switch. The chosen setting survives Reset or applying a new team during this
session. It is not saved between page reloads. Actions lock the checkbox briefly
while animations resolve.

## Training dummies and setup

Dummies are always immortal (`∞ HP`) and never attack. They only react to incoming
hits: a flash, damage number and a small 6–18 px recoil away from the attacker,
returning to the same anchor over 480 ms. Damage numbers remain readable for 900 ms.
Neither reaction can inflict damage on the player.

| Rank | HP | DEF | Retaliation |
| --- | --- | --- | --- |
| I · Straw | ∞ | 0 | None |
| II · Reinforced | ∞ | 30 | None |
| III · Armored | ∞ | 60 | None |

Practice Setup selects the team, the training dummy's element and rank, the board,
starting HP 50/75/100% and starting mana 0/50/100. Start new session applies the
draft. Cancel and Escape preserve the current session.
Practice loads each pet's equipped gear from Pets when you enter. Upgraded
stats and completed set effects apply during the visit, including after a
reset. The developer lobby preview uses its own saved equipment instead.
Practice has no turn limit. Shields still expire at the end of a matching turn;
because dummies never attack, practice measures shielding generated, not blocked
incoming damage. Internal reducer metrics remain available without a dashboard.

## Implementation and assets

- `game-core`: pure `swapTiles`, `useSkill`, `useUltimate`, `switchHero` and
  `setPracticeSwitchCooldown` reducers. `PET_SKILLS` is the shared balance/copy
  definition. Switching and Ultimate eligibility are enforced here, not only by UI.
- `practice-ui.ts`: stable fighter nodes, English HUD, compact skills and controls.
- `board-preview.ts`: input locking, turn playback and settings integration.
- `battle-motion.ts`: battle portraits while waiting and action atlases during attacks and casts, with runtime lunge, recall, deployment, projectile and hit reactions.
- Motion stops for reduced-motion preference, offscreen/hidden views or settings.
  Cancellation cleans up particles and animations without changing game results.

This update reuses existing artwork and fonts. No new raster asset or extra
texture was added. The skill atlas remains 576×192 WebP (45,256 file bytes,
432 KiB nominal decoded RGBA), backed by its retained PNG master. Regular and
Ultimate icons share the same atlas. Board, dummy and arena assets are unchanged.

## Verification and scope

28 game-core tests cover board rules, full Rage, all three Ultimates, caps,
cooldown counting, invalid actions, no retaliation and immutable practice toggles.
9 browser tests cover real matching to charge Ultimate, selected-pet skills,
cooldown enforcement, unchanged brightness while busy, English text, keyboard,
mobile 360/390 px, input locking and cancellation. Build runs asset checks,
ESLint, TypeScript and Vite.

This is a client training prototype with three sample pets. Account collection,
the planned 10-pet roster, gacha, rewards and server battle persistence are not
connected. The UI performs no account-data mutations.
