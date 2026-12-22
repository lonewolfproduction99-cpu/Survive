# Third-party art and sound library

Free art kept for Survive, with licences. Only what `tools/art/slice_pack.py` cuts into `game/assets/art` (and `tools/audio/build_sounds.py` into `game/assets/audio`)
ships in the game; the rest is a library to reuse. Rule: no generative AI in anything players see or hear,
and only CC0, CC-BY or commercial-OK licences. Record each pack's author, licence and url in its README and in
`art/asset_sources.json`.

| Folder | Author | Licence | AI checked | Status |
|---|---|---|---|---|
| `ninja_adventure/` | Pixel-Boy & AAA | CC0 | yes: the page says no generative AI | **shipping** (main style) |
| `inkbubi_forest_animals_free/` | inkBubi | CC0 | **no** (itch page unreachable from here) | library, best style match for animals |
| `scratchio_wild_animals/` | ScratchIO | CC0 | 2019, before AI tools | **shipping**: the rabbit, deer, boar, fox, wolf and bear |
| `ninja_adventure/Audio/` | Pixel-Boy & AAA | CC0 | as above | **shipping**: effects, ambience, jingles, two music tracks (only the files used are kept) |
| `nps_yellowstone_sounds/` | U.S. National Park Service | public domain | field recordings | **shipping**: wolves, red fox, fire, thunder, birds |
| `fws_bear_growls/` | AntumDeluge (U.S. Fish & Wildlife recordings) | CC0 | field recordings | **shipping**: the bear |
| `rubberduck_creature_sfx/` | rubberduck | CC0 | 2018, own voice | **shipping**: the boar's grunts, eating |
| `qubodup_dog_sounds/` | qubodup | CC0 | 2018, a real dog | **shipping**: the wolves' snarl |

## What there is for Survive

**Animals**
- Deer: ScratchIO `Deer` (stag, side view) **is in the game**; inkBubi `doe` (top-down, 4 directions; needs
  the AI check) is an alternative.
- Rabbit: ScratchIO `Rabbit` (side view; idle, hop, run). No top-down rabbit in a matching style yet.
- Predators and others: inkBubi `fox`, `owl`, `squirrel`, `frog`; ScratchIO `Fox`, `Wolf`, `Bear`, `Boar`.
- Ninja Adventure `Actor/Animal`: boar, cow, horse, dog, cat, chicken, frog, fish and more (cute style);
  `Actor/Monster`: Bear, Owl, Snake, Mouse, Mole, Racoon, Fish, Butterfly, Lizard are cartoon monsters
  rather than wildlife, but Snake, Owl, Fish and Butterfly could pass.

**Characters (Ninja Adventure `Actor/Character`, 95 of them, each with walk/idle/attack in 4 directions)**
- One per profession is possible, e.g. Hunter (now), Caveman or Monk (lumberjack, herbalist), OldMan,
  Eskimo (cold maps), CamouflageGreen (scout), Woman / Cavegirl / Boy (more player choices).

**Fishing**: Ninja Adventure `Items/WeaponCharacter/Fishing Rod`, `Items/Food/Fish`, `Actor/Monster/Fish`,
water tiles in `Backgrounds/Tilesets/TilesetWater.png` (lily pads, ripples, a boat, a jetty).

**Weather and effects** (`FX/`): Rain, RainOnFloor, Snow, Clouds, Leaf, Fog, Raylight, fire, sparks, hit
smoke.

**Interface** (`Ui/`): pixel font `Font/NormalFont.ttf`, dialog boxes and choice boxes, wood and stone
themes (9-slice panels and buttons), hearts and bars, emotes, 4-direction arrows, skill icons.

**More maps**: desert, snow, volcano, dungeon, temple, village and house tilesets in `Backgrounds/Tilesets`.
