# Survive: notes for Claude sessions

The game is called **Into the Thicket** (title screen, project name, covers, link page). Code names stay `Survive`
(repo, `gdjs.Survive`, `SV`, `game/Survive.json`, save keys `survive.*`) so saves carry over.

Top-down wilderness survival for phones held upright, GDevelop 5. Design: the owner's claude.ai doc
"Wilderness survival game: design". Built the same way as the owner's Last Knight: Depths (RetroKnight repo).

## Architecture

- `game/Survive.json` is **generated** by `python3 tools/build_project.py` from `data/game_data.json`
  (global variables) and `src/*.js` (external events `Systems`, sorted order). `MyEvents` is the owner's and
  is preserved. The build refuses to overwrite editor edits (`game/.build_stamp.json`): run
  `tools/sync_from_gdevelop.py --check`, review, then sync.
- Each `src/*.js` runs as its own function: every file starts with `const SV = (gdjs.Survive = gdjs.Survive || {});`.
- Scenes: `Menu` (`SV.Menu`, src/06) and `Area` (`SV.Area`, src/11 plus the mixins `SV.Panels`, `SV.Hunt`
  and `SV.Cooking` from src/10_*; a mixin file must sort before `11_area.js`). Each scene
  has the objects `Shape` (shape painter), `UiText`, `Art` (one sprite object; every picture is an animation,
  made with `SV.sprite(scene, layer, anim, x, y, z)`), and the tiled `Ground` and `Forest`.
- Art: the CC0 Ninja Adventure pack. `python3 tools/art/slice_pack.py` cuts the sheets kept in
  `art/third_party/ninja_adventure/` into `game/assets/art/*.png` plus `manifest.json` (frames, origin, frame
  time), pre-scaled with nearest-neighbour (world x3, item icons x2); build_project turns the manifest into
  `Art`'s animations. Re-run the slicer, then build, after changing it. Record sources in
  `art/asset_sources.json` and `CREDITS.md`. Rabbit: ScratchIO's (`art/third_party/scratchio_wild_animals`,
  mirrored to face right, x1.5; idle, hop while grazing, run when fleeing). Deer: ScratchIO's too (x1.2; `deer_idle` grazes, `deer_walk`,
  `deer_run`, `deer_alert` head up; `deer_bedded` and `carcass` are cut from frame 0). All
  animal pictures face right; `View.moveAnimal` flips them. Trees' origin is the trunk foot. Things that stand up sort by their feet
  (`View.yz(y) = 100 + y`); flat things use 10-30. The camp is rebuilt only when `drawCamp`'s signature changes.
  Item pictures: `SV.View.icon(itemId)`.
  Shape painter antialiasing must stay "none" (its FXAA filter per object cost 4x the frame rate).
  Shape painters have no opacity: use `SV.alpha(o, a)`.
- `SV.run` is the single source of truth (setup, clock, skills XP, bag, player stats, the current area as
  data). Saved as JSON in localStorage `survive.run`. The Area scene rebuilds everything from it.
- Layers in Area: `""` world (camera follows), `Night` (darkness, a torus hole around a lit fire), `UI`.
- Input: `SV.Input.poll` tracks every finger (ids from 2; id 1 is the mouse, ignored near touches).
  Left side starts the joystick, the `action` hit is the action button (hold with a spear = aim).
  `SV.Input.hold(ms)` drops new touches (used when a panel changes under a tapping finger).
- Time: `Balance.DayMinutes` real minutes per day; `SV.Run.hoursFor(dt)`. Bag, craft, skills and travel
  panels pause time; camp and the fire plow do not.
- Rabbits (src/03): trails between burrow and favourite bushes; tracks every `TrackSpacing`; snares catch on
  contact; `offline()` handles sleep (catch chance from fresh tracks under the snare).
- Deer (src/03_deer, `area.deer`, `area.blood`): graze/alert/flee/wounded/bedded; `Hp` 2, a full bow draw
  does 2, a spear or half draw 1. Deer tracks carry `k: 'd'` and are left out of snare counts. A kill leaves
  an object `t: 'carcass'` (butcher needs an item with `Knife`). Older saves get deer on load.
- Weapons (src/10_hunt): `currentWeapon()` from `run.weapon` and the bag; one shot in flight (`this.shot`);
  aims shorter than 0.15 s are cancelled.
- Cooking (src/10_cooking): `area.fire.cook = [{id, t}]` (t = hours on a lit fire), items with `CookHours`
  (`Boils` never burn); window = `CookWindowBase + level * CookWindowPerLevel`. `area.rack = {items}`
  smokes `Smokes` items over `SmokeHours`. `cookTick(hours)` runs every frame and in `passTime`.
- Weather (src/04_weather, data `Weather`): `run.weather = {kind, until, next, warned}` advances inside
  `SV.Run.advance` (so sleep, travel and crafting move it too); messages queue in `SV.Weather.pending`, the
  Area drains them to toasts. `player.wet` 0-100 (`wetTick` in the Area update, `passTime` and travel);
  `chill()` comes off `Body.feltTemp`. Fire fuel goes through `Area.burnFire` (rain multiplier, storms).
  Drawn by `View.drawSky` on the Night layer (screen space).
- Difficulty knobs (data `Difficulties`, read with `SV.Run.dif(key, def)`): Drain, Animals, ColdOffset,
  StartKcal, RegrowMul, WeatherBad, CookWindowMul, SickMul, NoticeMul, ExtraAreas, LostChance,
  LookoutChance. Hard and Iron Man must keep identical numbers (the owner wants both at the maximum).
- Navigation (src/07_travel): `area.paths` holds the area's options (each with `look` from `Travel.Vague`
  and the real `hint`); `run.known` is set only by climbing a hill (`t: 'hill'`, `Panels.climb`, panel
  `lookout`) and `area.scouted` shows real hints in the travel panel. `LostChance` adds a hidden area on
  a side path.
- Recipes may have `Tool` (an item flag), `Hours` (time passes) and `Perk` (a profession perk that skips the level).
- Traps: `area.traps = [{id, kind, x, y, state: set|sprung|caught, t}]`. No `kind` = rabbit snare (SV.Animals only
  looks at those); `kind: 'deer'` (item `Trap: "deer"`) and `'pit'` (item `Trap: "pit"`, dug from the bag) are
  handled in `SV.Deer.checkTraps` (each deer tries a trap once per pass, `d.tried`), `struggle` (a snared deer
  escapes at `DeerEscapePerHour`) and `offline` (returns `{snared, pits, escaped}`). Area: `deerTrap(tr)`;
  events in `Hunt.deerEvents`. A carcass by a deer trap takes the action button before the trap's reset.
- A deer that bolts from alert turns straight away from the player (`d.angle`), so it can be driven.
- Intro: `SV.Intro` (`src/12_intro.js`), a scripted run with `run.tutorial = {step, t, ...}` (never saved:
  `SV.Run.save` skips it; time runs at 0.25x until dusk). `steps[]` each have text, done(g, T), and optional
  enter / arrow (world point) / tag (button to frame). `SV.Intro.note('drink'|'throw')` hooks; the bear is
  `scripted` (Beasts.update skips it) and moved by `Intro.bear`, which calls die() itself. Seen flag
  `introDone` in survive.settings; play.js sets it for every scenario except `intro`. `SV.menuScreen` opens the
  menu on a given screen. The intro places a hill and 5 logs (`placeHill`), its travel step unlocks Travel on
  (`SV.Intro.canTravel`), and Beasts.populate adds nothing in it. Travel: `SV.Travel.hours(o)` is a way's
  walk time with the current load (`loadMul`), `canTravel()` is false over the carry limit. Ways have `miles` (Travel.MilesPerHour 2, a bit of
  noise); `run.miles` / `run.hoursWalked` count them. Getting lost: Travel.go uses the left area's `scouted`
  with Difficulty StrayChance / LostChance (compass and Navigation lower them). The `hill` object is shown
  to players as a lookout rock (its art is a rock outcrop). At fresh water a small Drink button shows when the action button does something else.
- Sound: `SV.Audio` (`src/05_audio.js`): `play(name)`, `playAt(name, x, y)`, ambient loops on channels
  2-5 from `ambience(area, p)` (weather, creek/sea, fire, birds), `music('menu'|'camp'|null)` on channel 1.
  Settings Sound/Music in `survive.settings` (title screen; the camp menu has one button that cycles all on -> no music -> all off). Files come from `python3 tools/audio/build_sounds.py`
  (sources in art/third_party, table in data/audio.json -> global variable `Audio`); re-run it, then build.
  Test: `sounds`.
- Other animals: `SV.Beasts` (`src/03_beasts.js`), `area.beasts = [{id, type, state, hp, ...}]`, numbers in
  `Animals.<type>` with `Kind` shy (fox) / charger (boar, bear) / pack (wolves: spawned at night, one roll per
  night, `area.wolfNight`). Map counts `Boars`, `Foxes`, `Wolves` (chance per night), `BearChance`; difficulty
  `Danger` scales damage (`SV.Body.wound`, `player.hurtBy` for the death text). Lit fire = safe
  (`Beasts.nearFire`). Carcasses have `beast: type` (anim `<type>_dead`); `Hunt.butcher` reads that type's
  Drop/Hide. Running beasts fall into set pits. Items with `Warmth` add to the felt temperature when carried.
  Track kinds: d deer, b boar, f fox, w wolf, B bear, none = rabbit. Test: `beasts`.
- Maps (data `Maps`): `Theme` picks the scene objects `Ground_<theme>`/`Forest_<theme>` (grass, snow, swamp,
  sand; build_project `THEMES`, textures from slice_pack). Per map: `TreeKinds` (animation weights, saved as
  `obj.kind`), `CreekColors`, `CreekWidth`, `CreekEdge` (a band along the area edge), `Salt` (no drinking or
  filling: `area.creek.salt`), `Springs` (objects `t: 'spring'`), `Herbs`, `Fish` (`area.fish`/`fishMax`, regrow
  in `World.regrow`), `FlintChance`, `LookoutMul`, `WeatherMul`, `Snow` (`Weather.snowing()`: names, flakes,
  `SnowWet`, `bottle_snow`), `ThirstMul`, own `Toward`/`Side`/`Vague` hints and `Rescue` text. `SV.Run.theme()`.
- Professions: perks read with `SV.Run.perk(name, def)`; item flags with `SV.Run.hasFlag` (`Pick`, `Rod`,
  `FireSteel`, `Compass`, `Knife`, `Axe`). Fishing is the `SV.Fishing` mixin (src/10_fishing, panel `fish`,
  its big button in UI group `fishbtn`, cleared by `closePanel`). `Hud.setSecond` takes up to two buttons.
- Web platforms: `SV.Platform` (`src/13_platform.js`) over Playgama Bridge. build_project bundles the extension
  from `tools/vendor/playgama-bridge/` (MIT) and fills its config's `leaderboards` (and `saas` when
  `Platform.SaasToken` is set); `tools/export.sh` writes `playgama-bridge-config.json` (tools/publish/bridge_config.py).
  Scenes start through `SV.Boot` (build_project scene code): it waits for `SV.Platform.ready()` (Bridge up; on a
  real platform `loadStored()` reads `keys()` in one storage.get into `cache`), then creates Menu/Area and sends
  game_ready (also to Bridge's mock: its loading overlay covers the canvas until then). `SV.Store` uses `cache` +
  batched `flush()` on a platform, localStorage otherwise. `interstitial(placement)` at new_area (travel),
  game_over (openEnd) and menu (quit); none in the intro; Bridge does the timing, no timers of ours.
  `tick(scene)` from both scenes; pause/mute (`halted()` stops Area.update). Rewarded:
  `rewardedMode()` platform / test (local, Bridge's `mock`) / none; `rewarded(placement, onReward, onEnd)`.
  Leaderboard: `boardType()`, `submit(score)`, `entries(done)`, `showNative()`. Playgama itself has no leaderboard:
  it needs a SaaS leaderboard made in the developer console (owner's decision; do not create it unasked).
- Desktop: `SV.Device.desktop()` (13_platform; Bridge `device.type` on a real platform, else no coarse pointer
  and no touch; `window.SV_TEST_DESKTOP` overrides; fixed once the platform is ready). `SV.Device.say()` rewrites
  touch wording (PHRASES, Tap->Click) in every `ui.text`. Hud `desk`: a "Space · label" hint bar with hit tag
  `action`, key list, `Bag (B)` bottom left, no stick; `actionRight` places the second/weapon buttons. Keys in
  `SV.Input.keys` (Shift/Alt come as 1016/2016...). A mouse press on the field = the action button; `cursorWorld()`
  aims. play.js `DESKTOP=1` (or scenario `desktop`): 1280x720, no touch.
  - iPadOS Safari has a Mac user agent and Bridge's device type reads only the user agent, so it says "desktop":
    `SV.Device.ipad()` (MacIntel + touch points) keeps touch controls. Any real finger sets `SV.Device.touched`:
    touch controls from then on (Area.update rebuilds the HUD when `hud.desk` changes). Scenario `ipad`.
- `Viewport.fit`: height 1280, width follows the window 560-2560 on every device (Playgama's 640x640 check failed
  with bars when only desktop widened).
- While `SV.Platform.halted()` the scene time scale is 0, so sprite animations freeze too (QA Tool pause check).
- Normal and Iron Man also save when an area scene starts in camp (a new run otherwise had no save until the
  player walked into camp). Hard still saves only on sleep.
- Two saves: the checkpoint `survive.run` (`SV.Run.save()`: the difficulty's rule, only in fair shape:
  `SV.Run.unsafe()`, Balance.SaveSafe) is where a death goes back to (`load(true)`); the resume save
  `survive.resume` (`saveResume()`, written by Save & quit whatever your shape) is what Continue loads, so the
  fire and lean-to are as you left them. A death drops the resume save; Iron Man always saves. Scenario `saves`.
- Tool wear: `Items[].Uses`; `SV.Run.use(id, n, keep)` / `useFlag(flag, n)` (sturdiest tool with the flag first,
  `run.wear[id]`), a warning at Balance.Wear.WarnAt, "broke!" and the item leaves the bag. Axe/pick per blow,
  knife per craft (Tool) and carcass, rod per cast, flint and steel per strike, bow per shot, spear per throw
  (a snapped spear is not left on the ground), bow drill per fire. Bag shows "% left". Scenario `wear`.
- Fire by friction needs a crafted bow drill (item `bow_drill`, flag FireDrill); the `fireplow` panel is the bow
  drill. A glowing ember still fails with Balance.DrillFail (skill, rain); `SV.testDrill` forces it in tests.
- Lighting a fire: `fireWays()` (steel, match, drill); with more than one, `openLight()` asks (`light:<id>`).
- Rest: `openRest()`, Balance.RestHours (Min/Max/Step) with `rest:minus/plus/go`.
- Camp `Craft / Bag`: `craftBagTabs(box, on)` puts `tab:craft`/`tab:bag` on both panels in camp (the bag's
  Close goes back to camp there). Pages fit the room under the tabs.
- Berries: bushes have `bk` (red/orange/white, weights Maps[].BerryKinds) -> Balance.BerryKinds item
  (raspberries, cloudberries, snowberries: mildly poisonous); `SV.World.berryOf(o)`. Art `bush_<kind>_<n>`.
- Sounds ship as mp3 (Playgama 3.3.2: compressed audio only). `tools/audio/build_sounds.py` writes them; loops
  are gapless in Chromium (LAME's delay header). Not checked in Safari.
- Map releases: Maps[].Released (now Pine Lake and Mountain Pass). Others show "Coming soon" and cannot be
  picked (`SV.Run.mapOpen`). Play-tests set window.SV_TEST_ALL_MAPS so every scenario can still use any map,
  except `release`, which checks the locked cards. To release a map, set Released true, rebuild, re-test.
- Recipes[].MapNeeds[map] replaces Needs on maps where an ingredient does not grow (`SV.Run.needs(r)`; the
  Island's berry bar: raspberries and a coconut). The `camp` scenario checks no recipe needs a missing berry.
- `Energy` on an item restores energy when eaten (berry bar: recipe Perk KnowsBars, the Cook; energy bar).
- Cook profession (PerfectCook): `perfectSpot(info)` is a yellow spot in the green cooking window (also from
  Balance.PerfectSpot.Level of Cooking). Taken off there, the food becomes `<id>+` (SV.item builds it: Perfect
  ..., Kcal x KcalMul). Scenario `camp` tests all of these.
- Player texts never mention areas: distances are miles (`milesFor`), walks miles and hours.
- Lands: `Travel.Lands` (forest, thick, meadow, rocky, silent, empty) with Mul per object/animal kind, Looks
  and Seen per map Theme; `SV.Travel.pickLand/landForHint/lookFor/themed`; `area.land`, `area.lm`. Barren lands
  weighted by Maps[].BarrenMul (Pine Lake 0) x Difficulties[].BarrenMul. Scenario `lands`.
- Fire before dark: `SV.Dusk` (`src/10_dusk.js`, Balance.DuskWarn). Toasts at 3 h, 1.5 h and at dusk (once
  each per day, `run.duskWarned`) say what the fire lacks (pit and missing materials, lighting, fuel past dusk)
  and "Head back to camp" when far away; the HUD's weather line shows "dark in 1.5 h · fire not lit". Not in the
  intro. Toasts over 60 characters wrap onto more lines; `ui.toast(msg, color, secs)`. Scenario `dusk`.
- Way buttons ("Which way?" and Travel): `ui.button(..., {sub, wrap: true, right})` puts the distance at the right
  of the label line and wraps the description at 24 px instead of shrinking one line. `area.scoutedFrom` is
  'tree' or 'rock'. Menu `header()` wraps its sub line. Scenario `scoutui` (run it at VW=340 VH=760 too).
- Text fit: `ui.labelAndSub` (every button with a sub) wraps a sub that does not fit onto two lines at
  Balance.UiSubMin (18) px, and a long label onto two, before it shrinks anything; only when the pair is too tall
  for the button does it shrink one line each. Every text remembers its asked size (`o.__req`). Scenario
  `textfit` walks every profession through the menus and every panel (and camp-menu states) and fails on any
  label shrunk below 80% or 18 px, off screen, out of its button, or overlapping; run it at the default size and
  at VW=340 VH=760 after changing any UI text. Camp-menu subs must stay short (about 22 characters). The HUD's
  weather line moves under the bars (22 px) when the top row is too full.
- QA Tool (Dec 2026): two local agent runs, notes in `tools/publish/QA_TOOL_RUN.md`.
- Language: `SV.Lang.pick()` once in `SV.Boot` (Bridge `platform.language`, also the mock's; `current` is it if in
  `Platform.Languages`, else 'en'; sets `<html lang>`). No text is translated yet: a translation would key texts
  by `SV.Lang.current`. Never read `navigator.language`. Tested in `bridge` (fake platform says 'de').
- Scores: `SV.Board` (`src/14_board.js`): `parts(run, outcome)`, `record()` once per run (`run.scored`) from the
  end panel, local top list `survive.board`, menu screen `board`.
- Care package: `SV.Care` mixin (`src/10_care.js`): camp item `camp:care`, `dropCare()` makes an object
  `t: 'crate'` (`got`, `rare`, `note`, `fall` seconds; the parachute is drawn by `View.drawCrates`), action
  'Open the crate' -> panel `care`. `run.careDay/careCount`. Art `crate_closed` = Ninja Adventure's chest. Test: `care`. Fake platform: scenario `bridge` (play.js sets `window.SV_TEST_BRIDGE`, calls in `window.__fb`).
- TikTok video: `tools/publish/tiktok.js` (shots, captions as `R.mark`) on `rec_lib.js` (Playwright `page.clock`
  paused after load: one `runFor(1000/30)` per frame, seeded `Math.random`, engine sound calls logged per frame), then
  `make_video.py` (caption band on top, game at 80%, sounds mixed with numpy, loudnorm -14 LUFS) ->
  `art/store/video/`. Bridge is not loaded offline, so rec_lib sets `rewardedMode` to 'platform' (no TEST label).
- Bridge comes from Playgama's CDN at run time (bridge.playgama.com/v2/stable), not from docs/. Its loading
  overlay (#loading-overlay, z 9999999) stays seconds after our title is up and eats clicks (CDP touch in
  play.js goes through it). `SV.Platform.releaseOverlay()` (called from gameReady) fades it and sets
  pointer-events none. Check with `node tools/test/first_click.js docs` (a real mouse click on New run).
  Without it Playgama's content check failed: "Play didn't start it" (Dec 26).
- Store art: scenario `store` (not a test; run with `DSF=2.6667`) -> `art/store/screenshots` (+ `clean/` without the UI
  layer); `tools/publish/make_covers.py` -> `art/store/cover_*.png` (TITLE/TAGLINE constants). `play.js` reads `DSF`.
- `data/game_data.json` keeps one row per line: after changing it from a script, run `python3 tools/fmt_data.py`.
- The profession screen selects with `profession:<id>` and confirms with `profession:go`.

## Testing

- GDevelop CLI: download `GDevelop-5-5.6.285-linux.zip` from GitHub releases, unzip, `tools/export.sh <dir> docs`.
- `node tools/test/play.js docs <out> <smoke|loop|systems|bowcook|weather|nav|ironman|fps|art|worlds|traps|beasts|sounds|intro|lost|care|bridge|desktop|ipad|saves|dusk|scoutui|textfit|wear|lands|camp|release>`. Taps and the joystick use CDP
  touch events. The test browser renders in software at about 15-25 fps, so rapid tapping (fire plow) is
  driven through `game.rub()`; the chase in `systems` can miss on a slow run.
- Harmless warnings: `Unable to find texture for resource ""`, `GPU stall due to ReadPixels`.

## Rules (same as the owner's other game)

- No generative AI in shipped art or sound. Placeholders must say so in the game.
- Commit messages end with the Co-Authored-By / Claude-Session lines.
- Never claim an untested feature works.
- Link build for claude.ai: `python3 tools/publish/make_link_build.py <dir>`, publish every file in `<dir>/build`.
  After publishing, check the result's `own_file_count` equals the number of files in `<dir>/build` (383 since sound: the sprites and sounds are separate files; publish with mode "replace" when files are added), or
  compare with `list_files`: once one engine file (`runtimeobject.js`) silently failed to upload and the game
  hung on the "Made with GDevelop" splash for the owner.
