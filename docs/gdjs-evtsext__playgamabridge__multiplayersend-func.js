
if (typeof gdjs.evtsExt__PlaygamaBridge__MultiplayerSend !== "undefined") {
  gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.registeredGdjsCallbacks.forEach(callback =>
    gdjs._unregisterCallback(callback)
  );
}

gdjs.evtsExt__PlaygamaBridge__MultiplayerSend = {};
gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.idToCallbackMap = new Map();


gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.userFunc0x14f9960 = function GDJSInlineCode(runtimeScene, eventsFunctionContext) {
"use strict";
const type = eventsFunctionContext.getArgument('Type');
const target = eventsFunctionContext.getArgument('Target');
const data = gdjs._playgamaBridgeExtension.actionParametersContainer;
gdjs._playgamaBridgeExtension.actionParametersContainer = {};

if (bridge.multiplayer) {
    bridge.multiplayer.send(type, data, target ? { to: target } : undefined);
}
};
gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.eventsList0 = function(runtimeScene, eventsFunctionContext) {

{


gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.userFunc0x14f9960(runtimeScene, eventsFunctionContext);

}


};

gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.func = function(runtimeScene, Type, Target, parentEventsFunctionContext) {
let scopeInstanceContainer = null;
var eventsFunctionContext = {
  _objectsMap: {
},
  _objectArraysMap: {
},
  _behaviorNamesMap: {
},
  globalVariablesForExtension: runtimeScene.getGame().getVariablesForExtension("PlaygamaBridge"),
  sceneVariablesForExtension: runtimeScene.getScene().getVariablesForExtension("PlaygamaBridge"),
  localVariables: [],
  getObjects: function(objectName) {
    return eventsFunctionContext._objectArraysMap[objectName] || [];
  },
  getObjectsLists: function(objectName) {
    return eventsFunctionContext._objectsMap[objectName] || null;
  },
  getBehaviorName: function(behaviorName) {
    return eventsFunctionContext._behaviorNamesMap[behaviorName] || behaviorName;
  },
  createObject: function(objectName) {
    const objectsList = eventsFunctionContext._objectsMap[objectName];
    if (objectsList) {
      const object = parentEventsFunctionContext && !(scopeInstanceContainer && scopeInstanceContainer.isObjectRegistered(objectName)) ?
        parentEventsFunctionContext.createObject(objectsList.firstKey()) :
        runtimeScene.createObject(objectsList.firstKey());
      if (object) {
        objectsList.get(objectsList.firstKey()).push(object);
        if (!(scopeInstanceContainer && scopeInstanceContainer.isObjectRegistered(objectName))) {
          eventsFunctionContext._objectArraysMap[objectName].push(object);
        }
      }
      return object;
    }
    return null;
  },
  getInstancesCountOnScene: function(objectName) {
    const objectsList = eventsFunctionContext._objectsMap[objectName];
    let count = 0;
    if (objectsList) {
      for(const objectName in objectsList.items)
        count += parentEventsFunctionContext && !(scopeInstanceContainer && scopeInstanceContainer.isObjectRegistered(objectName)) ?
parentEventsFunctionContext.getInstancesCountOnScene(objectName) :
        runtimeScene.getInstancesCountOnScene(objectName);
    }
    return count;
  },
  getLayer: function(layerName) {
    return runtimeScene.getLayer(layerName);
  },
  getArgument: function(argName) {
if (argName === "Type") return Type;
if (argName === "Target") return Target;
    return "";
  },
  getOnceTriggers: function() { return runtimeScene.getOnceTriggers(); }
};


gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.eventsList0(runtimeScene, eventsFunctionContext);


return;
}

gdjs.evtsExt__PlaygamaBridge__MultiplayerSend.registeredGdjsCallbacks = [];