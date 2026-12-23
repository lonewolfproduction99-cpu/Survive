# Playgama QA Tool run (local, agent mode, Dec 2026)

Two runs of Playgama's QA Tool against the game served from `docs/` on localhost (`mode=agent`, Playwright,
the QA Tool's audio sensor installed). Nothing was uploaded to Playgama. Results stayed local (`finish()`).

How to repeat: serve `docs/` (`python3 -m http.server 8765`), get a fresh link from the Playgama MCP tool
`get_local_game_qa_tool_link` (`mode: agent`), and follow its guide (`/qa-tool/certification.md`). Use a phone
user agent for the mobile run: the QA Tool's Bridge reads the device type from the user agent.

## Session 1 (build before the fixes below): 52 of 56, then one failure

Passed, with what was seen:

- **Startup:** `game_ready` arrived on the finished title menu. Bridge was the latest version (2.5.3). The first
  download is 1.96 MB.
- **Tutorial:** the intro is offered on the first New run. It was played to the end with touch input only: walk,
  gather, berries, eat, drink, camp, fire, spear, a missed rabbit, the lookout, the weight lesson, travel, then the
  bear and its end panel.
- **Play:** no blocking error. The run went on after the intro, and two deaths and reloads were handled.
- **Sound:** game audio is present (RMS 0.01-0.1). The in-game Sound button cycles On, No music, Off, On, and
  the sensor agreed at each step.
- **Platform mute:** sound went to 0 at once and stayed silent after the muted reload.
- **Rewarded ads (care package):**
  - success: the crate drops and its contents reach the bag;
  - closed early: nothing is given;
  - failed to load: nothing is given and the game carries on;
  - rewarded ads off: the button is gone and the camp still works;
  - the offer is optional, clear and can be declined.
- **Interstitial:** shown at the end of a run and on Save & quit. During the ad the frames were frozen and the
  sound was 0. After it, input and sound came back.
- **Storage:** saves go through Bridge storage (nothing in localStorage). A reload, then Continue, brought back
  the same day, hour and items.
- **Pause:** the game clock stopped and the sound was 0.
- **Sensitive content:** answered No. The hunting and the bear are pixel-art cartoon violence, with no blood.
- **Sign-in:** none in the game. Answered No.

Failed: **640x640: black bars.** Bridge said mobile, and the view only widened on desktop. Fixed (see below).

## Session 2 (fixed build): startup, pause and the 640x640 group

- **Startup:** passed again.
- **Pause:** frames changed 0% during the pause. Before the fix a rabbit's run cycle kept animating in place.
- **640x640, mouse only:**
  - no bars, overlaps or clipping on any screen (title, setup, camp, craft, skills, travel, field, bag);
  - the controls all worked: joystick drag, action button, menus, Save & quit, then Continue.

## Fixed after the run

- **Any window size:** the view fills every window (width 560-2560 on every device), not only on desktop.
- **Pause freezes everything:** while the platform halts the game, the scene time scale is 0.
- **iPad:** iPadOS Safari has a Mac user agent, so Bridge said "desktop" and the game showed no joystick. Apple
  touch screens now keep touch controls, and the first real touch on any device switches to touch controls.
- **Early save:** a new run is saved when it starts (Normal and Iron Man). Before, it was saved only once the
  player walked into camp.
- **Cold-death text:** it gives the right time of day, and mentions being soaked when that's the cause.

## Notes from the run (not failures)

- **Early close:** in the QA Tool's "closed early" rewarded case, Bridge reports opened then closed within about
  130 ms while the tool's dialog stays up. The game follows Bridge's state, so it resumes behind the dialog.
- **Doomed save (fixed later):** Normal's "Load last save" brought back a morning save made while frozen and
  soaked, and the player died again before reaching camp. Saves are now made only in fair shape.
