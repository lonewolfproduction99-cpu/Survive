
if (typeof gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress !== "undefined") {
  gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.registeredGdjsCallbacks.forEach(callback =>
    gdjs._unregisterCallback(callback)
  );
}

gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress = {};
gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.idToCallbackMap = new Map();


gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.userFunc0x1361c80 = function GDJSInlineCode(runtimeScene, eventsFunctionContext) {
"use strict";
const t = gdjs._playgamaBridgeExtension.tasksList[eventsFunctionContext.getArgument("TaskIndex")];
const tg = t && t.targets && t.targets[eventsFunctionContext.getArgument("TargetIndex")];
eventsFunctionContext.returnValue = tg ? tg.progress : 0;

};
gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.eventsList0 = function(runtimeScene, eventsFunctionContext) {

{


gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.userFunc0x1361c80(runtimeScene, eventsFunctionContext);

}


};

gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.func = function(runtimeScene, TaskIndex, TargetIndex, parentEventsFunctionContext) {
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
if (argName === "TaskIndex") return TaskIndex;
if (argName === "TargetIndex") return TargetIndex;
    return "";
  },
  getOnceTriggers: function() { return runtimeScene.getOnceTriggers(); }
};


gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.eventsList0(runtimeScene, eventsFunctionContext);


return Number(eventsFunctionContext.returnValue) || 0;
}

gdjs.evtsExt__PlaygamaBridge__TaskTargetProgress.registeredGdjsCallbacks = [];