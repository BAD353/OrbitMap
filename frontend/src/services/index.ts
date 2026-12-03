import { Cartesian3 } from "cesium";
import { gstime } from "satellite.js";
import type { Satellite } from "../types/satellite/satellite";
import type { PropagateWorkerRequest } from "../types/worker/propagateWorkerRequest";
import type { Orbit } from "../types/orbit/orbit";
import { createPropagateWrapper } from "./propagation/propagateWrapper";
import { loadElsetData } from "./storage/loadElsetData";
import { loadSatelliteData } from "./storage/loadSatelliteData";
import { interpolateECEF } from "../util/interpolateECEF";

let satelliteList: Satellite[] = [];
let satelliteIDMap: Map<string, number> = new Map();

let shownOrbitIDs: string[] = [];
let orbitMap: Map<string, Orbit> = new Map();

const ORBIT_UPDATE_INTERVAL: number = 60_000;

let decayCallbacks: Map<string, (decayDate: Date | undefined) => void> = new Map();

let hasLoaded: boolean = false;

export async function loadLocalData() {
  await loadSatelliteData().then((satellites) => {
    satelliteList = satellites;
    satelliteIDMap.clear();
    for (let i = 0; i < satelliteList.length; i++) {
      satelliteIDMap.set(satelliteList[i].noradID, i);
    }
  });
  await loadElsetData().then((elsets) => {
    const elsetMap = new Map(elsets.map((elset) => [elset.noradID, elset]));
    satelliteList.forEach((satellite, index) => {
      satelliteList[index].latestElset = elsetMap.get(satellite.noradID);
    });
  });
  hasLoaded = true;
}

const propagateWrapper = createPropagateWrapper((res) => {
  if (res.success == false) return;
  for (let update of res.updates) {
    const id = satelliteIDMap.get(update.noradID);
    if (id == undefined) continue;
    if (update.state == undefined) {
      satelliteList[id].latestECEFPositions = [];
      continue;
    }
    satelliteList[id].latestECEFPositions.push(update.state);
  }
  for (let orbit of res.orbits ?? []) {
    if (!shownOrbitIDs.includes(orbit.noradID)) continue;
    orbitMap.set(orbit.noradID, orbit);
  }
  for (let decay of res.decays ?? []) {
    const onResult = decayCallbacks.get(decay.noradID);
    if (onResult == undefined) continue;
    decayCallbacks.delete(decay.noradID);
    onResult(decay.decayDate == undefined ? undefined : new Date(decay.decayDate));
  }
});

export function propagateWorkerInit() {
  let request: PropagateWorkerRequest = {
    type: "setElements",
    satelliteList: satelliteList,
  };
  propagateWrapper.send(request);
}

export function propagateSatellites() {
  let request: PropagateWorkerRequest = {
    type: "propagateSelected",
    propagateList: [],
  };

  const now = (new Date()).getTime();

  for (let i = 0; i < satelliteList.length; i++) {
    while (
      satelliteList[i].latestECEFPositions.length > 2 &&
      satelliteList[i].latestECEFPositions[2].epoch < now
    ) {
      satelliteList[i].latestECEFPositions.shift();
    }
    let lastDate =
      satelliteList[i].latestECEFPositions.length == 0
        ? undefined
        : satelliteList[i].latestECEFPositions[satelliteList[i].latestECEFPositions.length - 1].epoch;
    while (lastDate == undefined || lastDate <= Date.now() + 2 * 5000) {
      //update every 5 seconds with a 2x buffer
      lastDate = lastDate ? lastDate + 5000 : Date.now();
      request.propagateList.push({
        satelliteID: satelliteList[i].noradID,
        time: lastDate,
      });
    }
  }
  propagateWrapper.send(request);
}

export function propagateOrbits() {
  let request: PropagateWorkerRequest = {
    type: "propagateOrbits",
    orbitList: [],
  };

  const now = Date.now();

  for (let satelliteID of shownOrbitIDs) {
    const orbit = orbitMap.get(satelliteID);
    //orbits slowly change, so they are updated from time to time
    if (orbit && now - orbit.epoch < ORBIT_UPDATE_INTERVAL) continue;
    request.orbitList.push({
      satelliteID: satelliteID,
      time: now,
    });
  }
  if (request.orbitList.length == 0) return;
  propagateWrapper.send(request);
}

export function setShownOrbits(satelliteIDs: string[]) {
  shownOrbitIDs = satelliteIDs;
  for (let satelliteID of orbitMap.keys()) {
    if (!shownOrbitIDs.includes(satelliteID)) orbitMap.delete(satelliteID);
  }
  propagateOrbits();
}

export function estimateDecay(
  satelliteID: string, 
  onResult: (decayDate: Date | undefined) => void, //undefined if it doesn't decay soon enough
) {
  decayCallbacks.set(satelliteID, onResult);
  let request: PropagateWorkerRequest = {
    type: "estimateDecays",
    decayList: [{
      satelliteID: satelliteID,
      time: Date.now(),
    }],
  };
  propagateWrapper.send(request);
}

export function getSatellites() {
  return satelliteList;
}

export function getSatelliteByID(satelliteID: string): Satellite | undefined {
  return satelliteList.find(sat=>sat.noradID === satelliteID);
}

let hasLaunchedPropagation = false;

function continiousPropagation(onUpdate: Function) {
  setInterval(() => {
    propagateSatellites();
    propagateOrbits();
    onUpdate();
  }, 2500); //about half the span, to distribute load more evenly
}

export function launchPropagation(onUpdate: Function) {
  if (!hasLaunchedPropagation && hasLoaded) {
    hasLaunchedPropagation = true;
    propagateWorkerInit();
    continiousPropagation(onUpdate);
  }
}

export function getSatellitePosition(id: number | string, 
  time: number, 
  result?: Cartesian3,
): Cartesian3 | undefined {
  let pos: number | undefined = undefined;
  let i = typeof(id) === "string"? satelliteIDMap.get(id): id;
  if (i === undefined) return undefined;
  for (let j = 0; j < satelliteList[i].latestECEFPositions.length-1; j++) {
    if (
      satelliteList[i].latestECEFPositions[j].epoch <= time 
      && time <= satelliteList[i].latestECEFPositions[j+1].epoch
    ) {
      pos = j;
      break;
    }
  }
  if (pos === undefined) {
    return undefined;
  }
  const state = interpolateECEF(
    satelliteList[i].latestECEFPositions[pos], 
    satelliteList[i].latestECEFPositions[pos+1], 
    time
  );
  if (!state) {
    return undefined;
  }
  if(!result) result = new Cartesian3();
  result.x = state.pos.x*1000;
  result.y = state.pos.y*1000;
  result.z = state.pos.z*1000;
  // if (id === 0) console.log("running", result);
  return result;
}

const VELOCITY_STEP: number = 2500;
const velocityBeforeScratch = new Cartesian3();
const velocityAfterScratch = new Cartesian3();

export function getSatelliteVelocity(id: number | string, 
  time: number, 
  result?: Cartesian3,
): Cartesian3 | undefined {
  //meters per second, averaged over a few seconds so that it changes smoothly between the propagated positions
  let beforeTime = time - VELOCITY_STEP;
  let afterTime = time + VELOCITY_STEP;
  let before = getSatellitePosition(id, beforeTime, velocityBeforeScratch);
  let after = getSatellitePosition(id, afterTime, velocityAfterScratch);
  if (!before) {
    beforeTime = time;
    before = getSatellitePosition(id, beforeTime, velocityBeforeScratch);
  }
  if (!after) {
    afterTime = time;
    after = getSatellitePosition(id, afterTime, velocityAfterScratch);
  }
  if (!before || !after || beforeTime === afterTime) {
    return undefined;
  }
  if(!result) result = new Cartesian3();
  result.x = (after.x-before.x)/(afterTime-beforeTime)*1000;
  result.y = (after.y-before.y)/(afterTime-beforeTime)*1000;
  result.z = (after.z-before.z)/(afterTime-beforeTime)*1000;
  return result;
}

export function getOrbitPositions(satelliteID: string, 
  time: number, 
  result?: Cartesian3[],
): Cartesian3[] | undefined {
  const orbit = orbitMap.get(satelliteID);
  if (orbit === undefined || orbit.points.length < 2) {
    return undefined;
  }
  //the orbit is stored in ECI, so it is rotated to where the Earth is at the given time
  const gmst = gstime(new Date(time));
  const cos = Math.cos(gmst);
  const sin = Math.sin(gmst);

  if(!result) result = [];
  result.length = orbit.points.length;
  for (let i = 0; i < orbit.points.length; i++) {
    if (!result[i]) result[i] = new Cartesian3();
    result[i].x = (orbit.points[i].x*cos + orbit.points[i].y*sin)*1000;
    result[i].y = (-orbit.points[i].x*sin + orbit.points[i].y*cos)*1000;
    result[i].z = orbit.points[i].z*1000;
  }
  return result;
}
