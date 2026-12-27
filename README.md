# Into the Thicket

A top-down wilderness survival game for phones held upright. (Code name `Survive`: the repository, `gdjs.Survive`,
the `SV` namespace and the save keys `survive.*` keep that name so saves carry over.)

A top-down wilderness survival game for phones held upright, made with GDevelop 5. You crash in the
wild, pick a direction, and survive area by area until you reach a road. Everything you do happens with
your hands: you walk with a joystick, pick things up, chase rabbits, throw a spear, set snares on rabbit
trails, stalk deer with a bow, rub sticks for fire, and pull food off the fire before it burns.

The design document is the owner's "Wilderness survival game: design" doc on claude.ai.

**Status: first prototype**, labelled as one on the title screen. The art is the free **Ninja Adventure**
pack by Pixel-Boy and AAA (CC0, no generative AI; see CREDITS.md). The animals are ScratchIO's
(CC0). The creek, tracks, aiming, night, weather and the
interface are drawn by code.

## What is in the prototype

- **Run setup:** difficulty (Normal, Hard, Iron Man), map, profession (a grid of seven with details
  underneath), two extra items.
- **Maps** (each has its own ground, trees, creek colours, temperatures, wildlife and signs of the road):
  At launch only Pine Lake and Mountain Pass can be picked; the Swamp and the Island show as "Coming soon"
  until `Released` is set to true for them in `data/game_data.json` (Maps).
  - *Pine Lake*: the mild training map.
  - *Mountain Pass*: snow ground and snowy pines, freezing nights, snow instead of rain (it soaks you
    less, and a bottle fills with snow you must melt at the fire), lots of rock and flint, clean meltwater,
    more lookout rocks.
  - *Swamp*: dark grass, dead trees, a wide murky creek (often bad water), more rain and fog, lots of
    mushrooms, healing herbs and fish, few stones.
  - *Island*: sand and palms, hot (you get thirsty faster), salt sea along one edge (no drinking, good
    fishing), springs for fresh water, palms to shake for coconuts (food and drink).
- **Professions** (starting skills, kit and a perk):
  - *Hunter*: tracks seen further, better snares, bows without the Toolmaking level.
  - *Lumberjack*: hatchet, fewer chops, cheaper lean-to.
  - *Herbologist*: plant guide, more berries, knows poisonous mushrooms.
  - *Miner*: pickaxe (rocks give stones and flint in fewer blows) and flint and steel (lights fires without
    matches). Anyone can make a stone pick; flint makes a flint knife and 5 arrows at a time.
  - *Fisher*: fishing rod, longer bites and more double catches. Anyone can make a rod.
  - *Medic*: 3 bandages, picks 2 herbs at a time, sickness is milder and shorter, heals faster.
    Herbal tea (2 herbs and boiled water) cures sickness; bandages can be made from herbs and cordage.
  - *Cook*: knows berry bars (raspberries, cloudberries and a mushroom, or raspberries and a coconut on the
    Island, which has no cloudberries: food plus energy without resting),
    cooks more at once, and sees a yellow "perfect" spot in the green of the cooking bar: food taken off
    then is worth more calories. Anyone else sees the spot once Cooking reaches level 40.
  - *Scout*: climbs a tall tree for the lookout where there is no lookout rock, walks between areas faster, and the
    compass stops wrong turns on Hard and Iron Man.
- **Intro:** the first New run offers a guided intro (or Skip): walk, gather sticks, a stone and grass,
  pick and eat berries, drink at the creek, open the camp, build and light a fire, craft a spear, throw it
  at a rabbit and fetch it back, climb a big rock to see which way the road lies, pick up logs until the bag
  is too heavy to travel and drop one, then travel on towards the road. At the new camp night falls and a
  bear comes out of the trees; you cannot outrun it.
  "Play the intro again" is on the title screen. The intro is never saved.
- **Sound:** rain, storms, wind and snow, the creek (waves on the island), the camp fire crackling,
  birds by day, thunder; wolves howl at night, boars grunt and squeal, bears growl and roar, a fox calls in
  the dark; effects for picking, chopping, mining, fire, water, eating, throwing and shooting; quiet
  music in camp and on the title screen. Sound and Music switches are on the title screen; in camp, the "Sound" button cycles all on, no music, all off. All recordings
  are CC0 or public domain (see CREDITS.md).
- **Wild animals** (besides rabbits and deer; which ones live where depends on the map):
  - *Boar* (Pine Lake, swamp, island): get too close, or run near it, and it charges. A charge is fast
    but turns slowly, so sidestep at the last moment. Three hits; a badly hurt boar runs. Boar meat and a
    hide (a second way to make the hide pack).
  - *Fox*: shy and quick; one hit gives a pelt for a fur hood.
  - *Wolves* (Pine Lake, mountain, a few in the swamp): a pack may come at night. Out in the dark they
    circle you and lunge one at a time; inside your fire's light they keep off. Hurt one and the pack
    runs; they leave at dawn. Sleep with no fire and they may come into camp. Two pelts make a fur cloak.
  - *Bear* (a chance per area; more in the mountains): stands and watches, charges hard if you come close.
    Five hits: a bow or a spike pit (a charging bear falls in). Lots of meat; its hide makes a fur cloak.
  - Fur hood (+3 °C felt) and fur cloak (+6 °C) are worn just by carrying them. Hard and Iron Man animals
    hit harder (difficulty `Danger`).
- **Traps for deer:**
  - *Deer snare* (4 cordage, 2 sticks, a log; knife; Trapping 4): set it from the bag on a deer run. A deer
    that walks or runs into it is held alive: finish it with a knife, then butcher it. Leave it too long
    and it tears free (about 12% an hour), so check your snares. A missed catch springs the snare.
  - *Spike pit* (sharpened stakes: 8 sticks, knife, Trapping 3): "Dig pit" from the bag takes 2.5 hours and
    a lot of energy, and the pit stays, hidden under branches. Only a running deer falls in (a grazing one
    rarely): get on the far side of a deer and chase it across. A pit kills; reset it with 3 sticks.
  - Both also catch while you sleep, more often where many deer tracks pass.
- **Fishing** (with a rod, at the creek or the sea): cast, watch the float, strike when it dips (too early
  scares the fish, too late loses the bait), then reel: every tap pulls the fish in but tightens the
  line, the fish surges now and then, and the line snaps when it is too tight. Each area has a few fish,
  which come back slowly.
- **The crash:** search the wreck once, then pick one of three directions with hints.
- **An area:** a generated square map (trees, bushes, rocks, sticks, stones, dry grass, mushrooms, a creek,
  rabbit burrows) with the camp square in the middle.
- **Camp panel** (stand in the camp square): build and light a fire (match or fire plow minigame), add
  sticks and logs, build a lean-to, the cooking fire, the smoking rack, craft, rest, sleep, skills, travel
  on, save and quit.
- **Foraging:** joystick movement (light push sneaks, push walks, past the ring runs), a context action
  button (pick up, pick berries, chop with an axe, drink, grab a rabbit, check snares).
- **Rabbits:** graze along trails between burrow and bushes, notice you (less when sneaking), flee, tire
  after a few seconds of running, hide in burrows. Grab one that has not seen you, or run one down.
- **Spear:** hold the action button to aim (the cone narrows, shivering and exhaustion widen it), release to throw, pick the spear up again.
- **Bow:** carve a bow stave from a log, string it with cordage, make arrows (all need a knife and take
  time; a Hunter can make them without the Toolmaking level). Hold to draw: a half draw flies short and
  only wounds, a full draw reaches far and kills a deer, and holding too long makes your arm shake.
  Arrows can break. With both weapons, a switch above the action button picks one; a quick tap never shoots.
- **Deer:** graze in the open and notice you from far away. When one lifts its head, stand still or sneak
  and it calms down; come closer or run and it bolts. A wounded deer runs, leaves a blood trail and beds
  down, so you can follow it. Butcher the carcass with a knife: 3 raw venison (1.5 kg each) and a hide
  (for a hide pack, +6 kg carry).
- **Cooking fire:** food goes on the fire in slots (3, more with Cooking levels) and cooks in game time
  while the fire burns, even while you forage. Take it off in its green window: too early it is still
  raw, too late it burns to charred meat (water just boils). Cooking widens the window; a well-timed
  take-off gives extra XP. Sleeping with food on the fire burns it.
- **Smoking rack:** 4 sticks and a cordage. Raw meat smoked for 4 hours over a lit fire becomes light
  food for travel (smoked rabbit 0.35 kg, venison jerky 0.4 kg).
- **Tracks and snares:** rabbits leave tracks that fade; Hunters and Tracking see them from further.
  A snare catches rabbits that run over it, so it works on a busy trail; overnight, catches follow the
  fresh tracks under the snare.
- **Weather:** clear, cloudy, rain, storm and fog, changing every few hours (it follows you between
  areas). The sky warns an hour before rain, a storm or fog. Rain soaks you (less under a tree, not under
  the lean-to); wet clothes take up to 9°C off how warm you feel and dry slowly, fast by a fire. Wading
  soaks you too. Rain burns the fire faster, makes matches fizzle and the fire plow harder without the
  lean-to, and a storm can put out an unsheltered fire. Catch clean rainwater in empty bottles. Rain
  washes tracks away; rabbits stay in their burrows; rain and fog hide you from animals. Fog closes in
  around you; storms flash with lightning.
- **Body:** calories, water, body heat (air temperature, weather, fire, shelter, wet clothes), energy, health,
  sickness (creek water, raw meat, red-cap mushrooms).
- **Skills:** 13 skills, levels 1-50 from experience (Foraging, Woodcutting, Firecraft, Building,
  Toolmaking, Tracking, Hunting, Trapping, Cooking, Navigation train now).
- **Carry weight** and **travel** between areas; one path in each choice leads towards the road. The heavier
  the bag, the longer every walk takes (x 1 + 0.6 x load², so a full bag adds 60%); over the carry limit
  you cannot travel at all (Balance `TravelLoadSlow`, `CarryTravelMax`).
- **Getting lost:** the way out is long (10 areas on Pine Lake, 12 elsewhere, +3 on Hard and Iron Man) and
  you do not know where you are. The paths only say what you can see ("Along a stream", "The ground falls
  away"); some areas have a big lookout rock. Climb it in clear weather (not in fog or the dark, and it
  costs energy and time) to see the whole valley: which way the road is and roughly how many areas (and
  miles) away. That view is only good for the area you climbed in: leave an area without one and even the
  right way may bring you no closer (StrayChance: Normal 25%, Hard 40%), and a detour can turn you around,
  adding an area (LostChance 20% / 35%, halved after a look from a rock). A compass halves both, and
  Navigation lowers them; from Navigation 5 you get a hunch about which path is right. On Hard and Iron Man
  the rock's estimate is vaguer.
- **Miles:** every way shows its distance and walk time ("7 mi · 3.5 h"; the time grows with the bag's
  weight, the miles do not). The run counts miles and hours walked (Travel on panel, end of the run).
- **Difficulty:** Normal is meant to be fair but tough. Hard and Iron Man share the same harshest
  numbers: faster hunger and thirst, 5°C colder, fewer animals that notice you sooner, slower regrowth,
  more bad weather, a narrower cooking window, more sickness, a longer way to the road, fewer lookout rocks and
  more getting lost. They differ only in saving.
- **Score and Best runs:** every finished run (rescued or dead; not the intro) gets a score: miles x 10 +
  days x 50, and when rescued +5,000 plus 250 for each day under 20; Hard x 1.5, Iron Man x 2 (data `Score`,
  `Difficulties[].ScoreMul`). The end of the run shows it; the title screen's **Best runs** lists the 10 best on
  this device. On a web platform with a leaderboard (through Playgama Bridge) the score is sent there too, and
  if the platform lets the game draw it, Best runs gets an **Everyone** tab.
- **Care package (ad build):** in camp, **Care package** plays a rewarded ad the player chooses to watch; a
  plane drones over and a crate drifts down on a parachute a short walk from camp. Open it for 3 random
  supplies (energy bars, a boiled water bottle, matches, bandages, smoked fish, cordage, arrows, tea,
  jerky) and, 35% of the time, one rare item (compass, hunting knife, fire steel, fishing rod, hatchet, plant
  guide), plus an unsigned note. Once per in-game day, not at night, not in the intro (data `CarePackage`).
  Away from a real platform the reward comes at once with no ad, marked TEST (`Platform.TestRewardedAds`).
  A build without ads: `Platform.RewardedAds: false` or `python3 tools/build_project.py --no-ads`.
- **Web platforms (Playgama Bridge):** the game waits for Bridge and, on a real platform, for the saved data
  (run, settings, best runs: one Bridge storage read) before the menu shows; saves go back to Bridge storage in
  batches (never to the browser's own storage there). Interstitial ads are asked for at natural pauses (walking to
  a new area, the end of a run, back to the menu; never in the intro); Bridge decides how often they show. The
  game pauses and goes quiet while an ad is open, the platform pauses it, or the page is hidden. Local play uses
  the browser's storage. `Platform.Interstitials: false` (or `--no-ads`) turns the interstitials off.
- **Language:** taken only from Bridge (the platform's language, never the browser's). The game is in English:
  any language it does not have (data `Platform.Languages`, today `["en"]`) falls back to English.
- **Desktop:** on a computer (Bridge's device type on a platform; a mouse and no touch screen elsewhere) there
  is no joystick or round action button. WASD or the arrows walk, Shift runs, C sneaks, Space / E / a click on the
  field acts (hold it to aim; the bow and spear point at the mouse cursor), Q switches weapon, B opens the bag,
  F presses the small button above the "Space" hint. Menus work with the mouse; texts say "click" and name keys
  instead of taps and the stick. Phones never see key hints. An iPad (which Bridge takes for a computer) gets touch controls, and on any
  device the first real touch switches to touch controls.
- **Any window:** the height is fixed and the width follows the window, so tall phones, tablets, square embeds
  and wide desktop windows are filled with no bars.
- **Saving:** Normal saves on entering camp; Hard only when you sleep (both only in fair shape: not freezing,
  parched, starving, badly hurt or just bitten, otherwise the last save is kept); Iron Man saves by itself and
  deletes the run when you die.
- **Saves:** Save & quit always keeps where you are (Continue); a death goes back to the last safe save.
- **Tools wear out:** every tool breaks after a number of uses; the bag shows how much is left.
- **Bow drill:** without matches or flint and steel, craft a bow drill; the ember can still fail to catch.
- **Lands:** each way leads to forest, thick forest, open meadow, rocky ground, silent woods or an empty plain,
  named in its walking description; the barren ones only on the harder maps, more on Hard and Iron Man.
- **Fire before dark:** from 3 h before dusk the game says what the camp fire still needs (pit, lighting, fuel)
  and tells you to head back when far away; the top bar shows "dark in 1.5 h · fire not lit".

## Editing

- `data/game_data.json`: all numbers and tables (balance, difficulties, maps, professions, skills, items,
  recipes, animals, travel). They become global variables you can edit in GDevelop.
- `src/*.js`: the game systems. They become the external events "Systems" (one JavaScript block per file).
- `game/Survive.json`: the GDevelop project, **generated** by `python3 tools/build_project.py`.
  Open it in GDevelop. Your own events go in the external events "MyEvents" (kept on rebuild).
  Changed data or code in GDevelop? Run `python3 tools/sync_from_gdevelop.py` before the next build.

## Store art

- Screenshots (1080x1920, the game itself): `DSF=2.6667 node tools/test/play.js docs <out> store`, then
  `cp <out>/[01]*.png art/store/screenshots/` and `cp <out>/clean_*.png art/store/screenshots/clean/` (the same
  views without the HUD, for the covers).
- TikTok video (1080x1920, 30 fps, about 37 s: menus, gathering and crafting at 2x, the spear hunt and the wolves at normal speed): `node tools/publish/tiktok.js docs <rec>` records the shots frame by
  frame on a paused clock with a seeded random (every take is the same), then `python3 tools/publish/make_video.py <rec>
  art/store/video/into_the_thicket_tiktok.mp4` adds the caption band and mixes the game's own sounds from the logged
  engine calls. Captions are the `R.mark('line 1|line 2')` calls in tiktok.js; `R.setSpeed(2)` fast-forwards a part (the video shows a 2x badge); the end card text is `END_TEXT` in
  make_video.py. Takes about 10 minutes here.
- Promo cuts from one take (`make_promo.py <rec> <out> tiktok|reddit`): TikTok 1080x1920, the bear chase first, then
  gathering, crafting, fishing, cooking, the spear hunt (slow-motion zoom), the wolves at night, the travel and the
  rescue (about 43 s, `into_the_thicket_tiktok_promo.mp4`). Reddit 1920x1080 from a landscape take
  (`REC_VW=640 REC_VH=360 REC_DSF=3 node tools/publish/tiktok.js docs <rec>`): the same shots in story order, calmer
  cuts, plain captions (about 44 s, `into_the_thicket_reddit.mp4`):
  `python3 tools/publish/make_promo.py <rec> art/store/video/into_the_thicket_tiktok_promo.mp4`, from the same
  recording. Its cut list (`CUTS`) finds the shots by their caption marks.
- Covers: `python3 tools/publish/make_covers.py` writes `art/store/cover_portrait.png` (1080x1920),
  `cover_square.png` (800x800) and `cover_landscape.png` (1920x1080) with the title in the Ninja Adventure font.
  The title and tagline are at the top of that script.

## Build and test

```
python3 tools/build_project.py
tools/export.sh <extracted GDevelop-5-5.6.285-linux.zip> docs     # needs xvfb-run
node tools/test/play.js docs <out dir> <smoke|loop|systems|bowcook|weather|nav|ironman|fps|art|worlds|traps|beasts|sounds|intro|lost|care|bridge|desktop|ipad|saves|dusk|scoutui|textfit|wear|lands|camp|release>
```

`docs/` is the HTML5 build (GitHub Pages can serve it).
