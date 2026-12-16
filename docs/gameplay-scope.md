# Gameplay scope and reference notes

This is an original browser implementation inspired by the publicly described systems of Evil Hunter Tycoon. It does not use the original game's code, sprites, music, UI artwork, or other proprietary assets.

## Reference-backed pillars
- Rebuild a ruined survivor settlement and manage its facilities.
- Hunters arrive with class, level/tier, and personality differences.
- Hunters autonomously use town facilities, hunt monsters, gather materials, and return to town for their needs.
- Town catalogue covers the central hall, exchange, bounty office, restaurant, tavern, inn, infirmary, training facilities, academy, weapon/armor/accessory/potion shops, refinery, processing shop, alchemist house, bank, monument of courage, fountain of life and library of knowledge.
- Hunters have health, hunger, mood and energy needs; their combat ability is affected by stats and class.
- Progression includes quests, equipment crafting/enhancement, training, reincarnation/traits, dungeons, field bosses and later competitive modes.

## Current playable slice
- Isometric diamond-tile settlement and corrupted forest rendered on Canvas, with depth-sorted buildings, hunters and monsters.
- Five hunter classes, personality modifiers, recruit action and hunter status panel.
- Autonomous hunting, monster respawns, loot/resource/gold rewards, experience and levels.
- Hunter needs route them to the matching isometric service-building coordinates; if a required service is not built, hunters do not path toward a nonexistent facility.
- Four hunting regions with distinct monster rosters, HP scaling, unlock thresholds, reward multipliers and resource-drop tables. Unlock thresholds and reward values are prototype balancing assumptions, not claims about exact original-game values.
- Class-specific combat modifiers for Berserker, Ranger, Paladin, Wizard and Dark Knight.
- Production loops: refinery converts iron to refined iron, processing shop converts wood and stone to processed goods, alchemist converts herbs and essence to potions; bank generates income, exchange sells wood, fountain restores health and courage monument restores mood.
- Save migration supplies defaults for the added resource inventory and zone selection.
- Construct/upgrade buildings, assign bounty hunters, train selected hunters.
- Forge-based gear enhancement (+0 to +10) with rising material cost and success risk.
- Academy-based reincarnation (up to five times at level 100) and ten selectable permanent traits.
- Local browser save, responsive management UI, event log.
- Automated tests for core progression/economy operations.

## Planned next milestones
1. Recreate deeper original systems: tier/rarity, class skills, gear slots, crafting recipes, enhancement risk, reincarnation and trait allocation.
2. Expand world progression: multiple hunting regions, monster families, dungeon expeditions and summonable field bosses.
3. Continue visual fidelity with hand-authored sprite sheets, building-specific animations, richer terrain transitions, editable tile placement and mobile touch controls.
4. Add balance telemetry and save migration/versioning before longer-term progression.

## Public references
- Official game listing: https://play.google.com/store/apps/details?id=com.superplanet.evilhunter
- Official Traditional Chinese hunter guide: https://evilhunter.zendesk.com/hc/zh-tw/articles/360039882831-%E7%8D%B5%E4%BA%BA
- Official building guide: https://evilhunter.zendesk.com/hc/zh-tw/articles/360039886271-%E4%BD%BF%E7%94%A8%E5%BB%BA%E7%AF%89%E7%89%A9%E6%96%B9%E6%B3%95
- Official reincarnation guide: https://evilhunter.zendesk.com/hc/zh-tw/articles/360039482912-%E7%8D%B5%E4%BA%BA%E8%BD%89%E4%B8%96


## Tile-grid and pathfinding batch
- Added a 25×15 settlement tile grid with 2×2 building footprints.
- Validates placement against map boundaries, the eastern river, and other buildings.
- Provides deterministic breadth-first pathfinding and reachable adjacent service-building tiles.
- Includes tests for the default building layout, collision rejection, route validity, service access, and moving a building footprint.
- This is a simulation foundation; the current UI renderer still uses its existing authored building coordinates until the placement editor is wired to this grid.
