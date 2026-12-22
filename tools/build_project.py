"""
Assemble game/Survive.json, the GDevelop 5 project, from:
  - data/game_data.json (each top-level table becomes a global variable, editable in GDevelop),
  - the JavaScript systems in src/*.js (the external events "Systems", one block per file).
The external events "MyEvents" (your own events) are kept from the existing project file.

Art: the sprites in game/assets/art (tools/art/slice_pack.py cuts them from the CC0 Ninja Adventure pack)
become one sprite object "Art" (one animation per picture) and the tiled objects "Ground_<theme>" and "Forest_<theme>".
Effects (creek water, tracks, night, weather, aiming) are still drawn by code with shape painters.

Run: python3 tools/build_project.py [--force]
"""

import glob
import json
import os
import sys
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sync_from_gdevelop as sync  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
GAME = os.path.join(ROOT, "game")
PROJECT = os.path.join(GAME, "Survive.json")
_ns = uuid.UUID("6f0c2b9e-31a4-4d0b-9a57-2c1e8d4f7a10")


def uid(key):
    return str(uuid.uuid5(_ns, key))


GAME_DATA = json.load(open(os.path.join(ROOT, "data", "game_data.json"), encoding="utf-8"))
# Sound names -> files in game/assets/audio (written by tools/audio/build_sounds.py).
_AUDIO = os.path.join(ROOT, "data", "audio.json")
AUDIO = json.load(open(_AUDIO, encoding="utf-8")) if os.path.exists(_AUDIO) else {"Sfx": {}, "Loops": {}, "Music": {}}
DATA_TABLES = [k for k in GAME_DATA if not k.startswith("_")]


VENDOR_BRIDGE = os.path.join(ROOT, "tools", "vendor", "playgama-bridge", "PlaygamaBridge.json")


def bridge_extension():
    """The Playgama Bridge extension (MIT, tools/vendor/playgama-bridge): rewarded ads and the leaderboard on web
    platforms (src/13_platform.js). Its config gets the leaderboard id and, if Platform.SaasToken is set, Playgama's
    SaaS leaderboard (needed on Playgama itself, which has no leaderboard of its own)."""
    plat = GAME_DATA.get("Platform", {})
    if plat.get("Bridge") is False or not os.path.exists(VENDOR_BRIDGE):
        return None
    ext = json.load(open(VENDOR_BRIDGE, encoding="utf-8"))
    fn = next(f for f in ext["eventsFunctions"] if f["name"] == "onFirstSceneLoaded")
    ev = fn["events"][0]
    code = ev["inlineCode"]
    nl = chr(10)
    text = nl.join(code) if isinstance(code, list) else code
    marker = '"leaderboards": [],'
    if marker not in text:
        raise SystemExit("PlaygamaBridge.json: no empty leaderboards list to fill (a new extension version?)")
    boards = [{"id": plat.get("Leaderboard", "best_run"), "isMain": True}]
    fill = '"leaderboards": ' + json.dumps(boards) + ","
    if plat.get("SaasToken"):
        saas = {"publicToken": plat["SaasToken"], "leaderboards": {"platforms": plat.get("SaasPlatforms", ["playgama", "qa_tool"])}}
        fill += nl + '    "saas": ' + json.dumps(saas) + ","
    text = text.replace(marker, fill, 1)
    ev["inlineCode"] = text.split(nl) if isinstance(code, list) else text
    return ext


def var(name, value):
    if isinstance(value, bool):
        return {"name": name, "type": "boolean", "value": value}
    if isinstance(value, (int, float)):
        return {"name": name, "type": "number", "value": value}
    if isinstance(value, str):
        return {"name": name, "type": "string", "value": value}
    if isinstance(value, list):
        return {"name": name, "type": "array", "children": [var_child(v) for v in value]}
    if isinstance(value, dict):
        return {"name": name, "type": "structure", "children": [var(k, v) for k, v in value.items()]}
    raise TypeError(value)


def var_child(value):
    v = var("", value)
    v.pop("name")
    return v


def base_obj(name, type_):
    return {"assetStoreId": "", "name": name, "persistentUuid": uid("obj-" + name), "type": type_,
            "variables": [], "effects": [], "behaviors": []}


def shape_object(name):
    """GDevelop shape painter: the code draws into it (relative coordinates, kept between frames)."""
    o = base_obj(name, "PrimitiveDrawing::Drawer")
    o.update({"fillColor": {"r": 255, "g": 255, "b": 255}, "outlineColor": {"r": 0, "g": 0, "b": 0},
              "fillOpacity": 255, "outlineOpacity": 0, "outlineSize": 0, "absoluteCoordinates": False,
              "clearBetweenFrames": False, "antialiasing": "none"})
    return o


def text_object(name, size=32):
    o = base_obj(name, "TextObject::Text")
    o.update({"bold": False, "italic": False, "smoothed": True, "underlined": False, "string": "Text", "font": "",
              "textAlignment": "left", "characterSize": size, "color": {"r": 255, "g": 255, "b": 255},
              "content": {"bold": True, "isOutlineEnabled": True, "isShadowEnabled": False, "italic": False,
                          "outlineColor": "20;24;18", "outlineThickness": 4, "shadowAngle": 90, "shadowBlurRadius": 0,
                          "shadowColor": "0;0;0", "shadowDistance": 3, "shadowOpacity": 160, "smoothed": True,
                          "underlined": False, "text": "Text", "font": "", "textAlignment": "left",
                          "verticalTextAlignment": "top", "characterSize": size, "lineHeight": 0,
                          "color": "255;255;255"}})
    return o


ART = os.path.join(GAME, "assets", "art")


def art_manifest():
    p = os.path.join(ART, "manifest.json")
    return json.load(open(p)) if os.path.exists(p) else {}


def build_resources():
    """Every picture in game/assets/art (cut from the Ninja Adventure pack by tools/art/slice_pack.py)."""
    res = []
    for f in sorted(glob.glob(os.path.join(ART, "*.png"))):
        n = os.path.basename(f)
        res.append({"file": "assets/art/" + n, "kind": "image", "metadata": "", "name": n,
                    "smoothed": False, "userAdded": True})
    # Sounds: music streams, effects and loops are preloaded.
    for f in sorted(glob.glob(os.path.join(ROOT, "game", "assets", "audio", "*.*"))):
        n = os.path.basename(f)
        if not n.endswith((".wav", ".mp3", ".ogg")):
            continue
        music = n.startswith("music_")
        res.append({"file": "assets/audio/" + n, "kind": "audio", "metadata": "", "name": n, "userAdded": True,
                    "preloadAsMusic": music, "preloadAsSound": not music, "preloadInCache": False})
    return res


def sprite_frame(image, origin):
    return {"hasCustomCollisionMask": False, "image": image, "points": [],
            "originPoint": {"name": "origine", "x": origin[0], "y": origin[1]},
            "centerPoint": {"automatic": True, "name": "centre", "x": 0, "y": 0}, "customCollisionMask": []}


def art_object(name):
    """One sprite object holding every picture as a named animation (the code picks one per instance)."""
    o = base_obj(name, "Sprite")
    anims = []
    for an, a in sorted(art_manifest().items()):
        anims.append({"name": an, "useMultipleDirections": False, "directions": [
            {"looping": bool(a["loop"]), "timeBetweenFrames": a["speed"] or 1.0,
             "sprites": [sprite_frame(f, a["origin"]) for f in a["frames"]]}]})
    o.update({"adaptCollisionMaskAutomatically": False, "updateIfNotVisible": False, "animations": anims})
    return o


def tiled_object(name, texture):
    o = base_obj(name, "TiledSpriteObject::TiledSprite")
    o.update({"texture": texture, "width": 384, "height": 384})
    return o


def layer(name, visible=True):
    return {"ambientLightColorB": 200, "ambientLightColorG": 200, "ambientLightColorR": 200,
            "camera2DPlaneMaxDrawingDistance": 5000, "camera3DFarPlaneDistance": 10000,
            "camera3DFieldOfView": 45, "camera3DNearPlaneDistance": 3, "cameraType": "",
            "followBaseLayerCamera": False, "isLightingLayer": False, "isLocked": False, "name": name,
            "renderingType": "2d", "visibility": visible,
            "cameras": [{"defaultSize": True, "defaultViewport": True, "height": 0, "viewportBottom": 1,
                         "viewportLeft": 0, "viewportRight": 1, "viewportTop": 0, "width": 0}],
            "effects": []}


def comment(text):
    return {"type": "BuiltinCommonInstructions::Comment",
            "color": {"b": 109, "g": 230, "r": 255, "textB": 0, "textG": 0, "textR": 0}, "comment": text}


def js_event(code):
    return {"type": "BuiltinCommonInstructions::JsCode", "inlineCode": code, "parameterObjects": "",
            "useStrict": True, "eventsSheetExpanded": False}


def link(target):
    return {"type": "BuiltinCommonInstructions::Link", "include": {"includeConfig": 0}, "target": target}


SRC_MARK = "SOURCE FILE: "


def systems_events():
    out = [comment("SURVIVE GAME SYSTEMS (shared by every scene).\n"
                   "Each JavaScript block below is one source file. You can edit them here in GDevelop; run "
                   "tools/sync_from_gdevelop.py afterwards so the repository (src/*.js) gets your changes.")]
    for f in sorted(glob.glob(os.path.join(ROOT, "src", "*.js"))):
        out.append(comment(SRC_MARK + "src/" + os.path.basename(f)))
        out.append(js_event(open(f, encoding="utf-8").read()))
    return out


MY_EVENTS_INTRO = ("YOUR EVENTS (kept when the project is rebuilt).\n"
                   "Add your own GDevelop events here: they run every frame in every scene, after the game update.")


def existing_project():
    try:
        return json.load(open(PROJECT, encoding="utf-8")) if os.path.exists(PROJECT) else {}
    except ValueError:
        return {}


def existing_external(old, name):
    for e in old.get("externalEvents", []):
        if e.get("name") == name:
            return e.get("events")
    return None


def scene_events(cls, intro):
    return [
        comment(intro),
        {"type": "BuiltinCommonInstructions::Standard",
         "conditions": [{"type": {"value": "SceneJustBegins"}, "parameters": [""]}],
         "actions": [], "events": [
             link("Systems"),
             js_event("// Start the scene once every system above is defined.\n"
                      "const SV = gdjs.Survive;\n"
                      "runtimeScene.__sv = new SV.Boot(runtimeScene, '%s');\n" % cls)]},
        comment("Every frame: the game update, then your own events (external events \"MyEvents\")."),
        js_event("const g = runtimeScene.__sv;\nif (g) g.update();\n"),
        link("MyEvents"),
    ]


THEMES = ["grass", "snow", "swamp", "sand"]


def scene_json(name, events, layers, bg):
    objects = [shape_object("Shape"), text_object("UiText"), art_object("Art")]
    for t in THEMES:  # one ground and one forest object per map look (Maps[].Theme)
        objects += [tiled_object("Ground_" + t, "ground_%s.png" % t), tiled_object("Forest_" + t, "forest_%s.png" % t)]
    return {
        "b": bg[2], "v": bg[1], "r": bg[0],
        "disableInputWhenNotFocused": True, "mangledName": name, "name": name,
        "standardSortMethod": True, "stopSoundsOnStartup": True, "title": "",
        "uiSettings": {"grid": False, "gridType": "rectangular", "gridWidth": 32, "gridHeight": 32, "gridDepth": 32,
                       "gridOffsetX": 0, "gridOffsetY": 0, "gridOffsetZ": 0, "gridColor": 10401023, "gridAlpha": 0.8,
                       "snap": False, "zoomFactor": 0.6, "windowMask": False, "selectedLayer": "",
                       "gameEditorMode": "instances-editor"},
        "objectsGroups": [], "variables": [], "instances": [], "objects": objects,
        "objectsFolderStructure": {"folderName": "__ROOT", "children": [{"objectName": o["name"]} for o in objects]},
        "events": events, "layers": layers, "behaviorsSharedData": [],
    }


def build():
    old = existing_project()
    menu = scene_json("Menu", scene_events("Menu", (
        "SURVIVE: Menu scene (title, difficulty, map, profession, starting items, the crash, first direction).\n"
        "The game systems are in the external events \"Systems\" (one JavaScript block per src/*.js file).")),
        [layer(""), layer("UI")], (24, 30, 22))
    area = scene_json("Area", scene_events("Area", (
        "SURVIVE: Area scene (one wilderness area: camp square, foraging, animals, travel).\n"
        "Layer \"\" is the world (the camera follows the player), \"Night\" darkens it, \"UI\" is the HUD.")),
        [layer(""), layer("Night"), layer("UI")], (52, 74, 40))
    mine = existing_external(old, "MyEvents") or [comment(MY_EVENTS_INTRO)]
    project = {
        "firstLayout": "Menu",
        "gdVersion": {"build": 285, "major": 5, "minor": 6, "revision": 0},
        "properties": {
            "adaptGameResolutionAtRuntime": True, "antialiasingMode": "MSAA", "antialisingEnabledOnMobile": True,
            "folderProject": False, "orientation": "portrait", "packageName": "com.lonewolfproduction.survive",
            "pixelsRounding": False, "projectUuid": uid("project"), "scaleMode": "linear",
            "sizeOnStartupMode": "adaptWidth", "templateSlug": "", "useDeprecatedZeroAsDefaultStringVariable": False,
            "version": "0.1.0", "name": "Into the Thicket",
            "description": "A top-down wilderness survival game for phones held upright.",
            "author": "", "windowWidth": 720, "windowHeight": 1280, "latestCompilationDirectory": "",
            "maxFPS": 60, "minFPS": 20, "verticalSync": False, "platformSpecificAssets": {},
            "loadingScreen": {"backgroundColor": 0, "backgroundFadeInDuration": 0.2,
                              "backgroundImageResourceName": "", "gdevelopLogoStyle": "light",
                              "logoAndProgressFadeInDuration": 0.2, "logoAndProgressLogoFadeInDelay": 0.2,
                              "minDuration": 1, "progressBarColor": 13148230, "progressBarHeight": 16,
                              "progressBarMaxWidth": 300, "progressBarMinWidth": 40,
                              "progressBarWidthPercent": 40, "showGDevelopSplash": True, "showProgressBar": True},
            "watermark": {"placement": "bottom-left", "showWatermark": False},
            "authorIds": [], "authorUsernames": [], "categories": ["simulation"], "playableDevices": ["mobile"],
            "extensionProperties": [], "platforms": [{"name": "GDevelop JS platform"}],
            "currentPlatform": "GDevelop JS platform",
        },
        "resources": {"resources": build_resources()},
        "objects": [], "objectsFolderStructure": {"folderName": "__ROOT", "children": []}, "objectsGroups": [],
        "variables": [var(k, GAME_DATA[k]) for k in DATA_TABLES] + [var("Audio", AUDIO)],
        "layouts": [menu, area],
        "externalEvents": [
            {"associatedLayout": "Area", "lastChangeTimeStamp": 0, "name": "Systems", "events": systems_events()},
            {"associatedLayout": "Area", "lastChangeTimeStamp": 0, "name": "MyEvents", "events": mine},
        ],
        "tests": [], "eventsFunctionsExtensions": project_extensions(old), "externalLayouts": [],
    }
    os.makedirs(GAME, exist_ok=True)
    with open(PROJECT, "w", encoding="utf-8") as f:
        json.dump(project, f, indent=1, ensure_ascii=False)
    sync.write_stamp(project)
    print("Wrote", PROJECT, "data tables:", len(DATA_TABLES), "source files:",
          len(glob.glob(os.path.join(ROOT, "src", "*.js"))))


def project_extensions(old):
    keep = [e for e in old.get("eventsFunctionsExtensions", []) if e.get("name") != "PlaygamaBridge"]
    br = bridge_extension()
    return keep + ([br] if br else [])


if __name__ == "__main__":
    # A build without ads (no care package button): python3 tools/build_project.py --no-ads
    if "--no-ads" in sys.argv:
        GAME_DATA.setdefault("Platform", {})["RewardedAds"] = False
        GAME_DATA["Platform"]["Interstitials"] = False
    if sync.edited_since_build() and "--force" not in sys.argv:
        print("game/Survive.json was changed in GDevelop since the last build.\n"
              "Run  python3 tools/sync_from_gdevelop.py  first to keep those changes,\n"
              "or   python3 tools/build_project.py --force  to throw them away.")
        sys.exit(1)
    build()
