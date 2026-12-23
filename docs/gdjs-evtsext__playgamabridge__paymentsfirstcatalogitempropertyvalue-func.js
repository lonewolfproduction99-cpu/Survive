
if (typeof gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue !== "undefined") {
  gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.registeredGdjsCallbacks.forEach(callback =>
    gdjs._unregisterCallback(callback)
  );
}

gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue = {};
gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.idToCallbackMap = new Map();


gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.userFunc0x13d7fc8 = function GDJSInlineCode(runtimeScene, eventsFunctionContext) {
"use strict";
const filterProperty = eventsFunctionContext.getArgument("FilterProperty");
const filterPropertyValue = eventsFunctionContext.getArgument("FilterPropertyValue");
const property = eventsFunctionContext.getArgument("Property");

const { paymentsCatalog } = gdjs._playgamaBridgeExtension;

if (paymentsCatalog.length <= 0) {
    eventsFunctionContext.returnValue = "";
    return;
}

const product = paymentsCatalog.find(item => item[filterProperty] === filterPropertyValue);

if (!product) {
    eventsFunctionContext.returnValue = "";
    return;
}
    
eventsFunctionContext.returnValue = isNaN(+property)
    ? product[property]
    : product[Object.keys(product)[property]];



};
gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.eventsList0 = function(runtimeScene, eventsFunctionContext) {

{


gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.userFunc0x13d7fc8(runtimeScene, eventsFunctionContext);

}


};

gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.func = function(runtimeScene, FilterProperty, FilterPropertyValue, Property, parentEventsFunctionContext) {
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
if (argName === "FilterProperty") return FilterProperty;
if (argName === "FilterPropertyValue") return FilterPropertyValue;
if (argName === "Property") return Property;
    return "";
  },
  getOnceTriggers: function() { return runtimeScene.getOnceTriggers(); }
};


gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.eventsList0(runtimeScene, eventsFunctionContext);


return "" + eventsFunctionContext.returnValue;
}

gdjs.evtsExt__PlaygamaBridge__PaymentsFirstCatalogItemPropertyValue.registeredGdjsCallbacks = [];