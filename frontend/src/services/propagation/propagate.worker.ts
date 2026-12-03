import {  eciToEcf, gstime, json2satrec, propagate, type OMMJsonObject, type SatRec } from "satellite.js";
import type { PropagateWorkerReturn } from "../../types/worker/propagateWorkerReturn";
import type { PropagateWorkerRequest } from "../../types/worker/propagateWorkerRequest";
import type { ECEFState } from "../../types/coordinates/ecef";
import type { Orbit } from "../../types/orbit/orbit";

const ORBIT_POINT_COUNT: number = 360;

const EARTH_RADIUS: number = 6371; //kilometers
const DECAY_ALTITUDE: number = 100; //kilometers

const DAY: number = 24 * 60 * 60 * 1000;
const YEAR: number = 365.25 * DAY;

const DECAY_FIRST_STEP: number = 5 * YEAR;
const DECAY_MAX_STEP: number = 100 * YEAR;
const DECAY_PRECISION: number = DAY;

function isDecayed(satrec: SatRec, time: number): boolean {
  const positionAndVelocity = propagate(satrec, new Date(time));

  //propagation fails when the satellite is not in orbit anymore
  if (positionAndVelocity == null) return true;

  const pos = positionAndVelocity.position;
  return Math.sqrt(pos.x*pos.x + pos.y*pos.y + pos.z*pos.z) < EARTH_RADIUS + DECAY_ALTITUDE;
}

function estimateDecayDate(satrec: SatRec, time: number): number | undefined {
  //first find a step where the satellite has decayed: 5 years, 10 years, 20 years...
  let notDecayedStep = 0;
  let decayedStep = DECAY_FIRST_STEP;
  while (!isDecayed(satrec, time + decayedStep)) {
    notDecayedStep = decayedStep;
    decayedStep = decayedStep * 2;
    if (decayedStep > DECAY_MAX_STEP) return undefined;
  }

  //then binary search between the last step in orbit and the first decayed step
  while (decayedStep - notDecayedStep > DECAY_PRECISION) {
    const middleStep = (notDecayedStep + decayedStep) / 2;
    if (isDecayed(satrec, time + middleStep)) decayedStep = middleStep;
    else notDecayedStep = middleStep;
  }
  return time + decayedStep;
}

let satList: SatRec[] = [];
let satIDMap: Map<string, number> = new Map();

self.onmessage = (e: MessageEvent<PropagateWorkerRequest>) => {
  if (e.data.type == "setElements") {
    satList = [];
    satIDMap.clear();
    for (let i = 0; i < e.data.satelliteList.length; i++) {
      const satellite = e.data.satelliteList[i];
      if (satellite.latestElset == undefined) continue;
      const omm: OMMJsonObject = {
        OBJECT_NAME: satellite.info.name,
        OBJECT_ID: satellite.info.intlDesignator,
        EPOCH: satellite.latestElset.epoch.toISOString(),
        MEAN_MOTION: satellite.latestElset.meanMotion,
        ECCENTRICITY: satellite.latestElset.eccentricity,
        INCLINATION: satellite.latestElset.inclination,
        RA_OF_ASC_NODE: satellite.latestElset.rightAscension,
        ARG_OF_PERICENTER: satellite.latestElset.perigeeArg,
        MEAN_ANOMALY: satellite.latestElset.meanAnomaly,
        CLASSIFICATION_TYPE:
          satellite.info.objectType == "U" || satellite.info.objectType == "C" ? satellite.info.objectType : undefined,
        NORAD_CAT_ID: satellite.noradID,
        ELEMENT_SET_NO: 999,
        REV_AT_EPOCH: satellite.latestElset.revNumAtEpoch,
        BSTAR: satellite.latestElset.bStar,
        MEAN_MOTION_DOT: satellite.latestElset.meanMotionDot,
        MEAN_MOTION_DDOT: satellite.latestElset.meanMotionDDot,
      };
      satList.push(json2satrec(omm));
      satIDMap.set(satellite.noradID, satList.length-1);
    }
    self.postMessage({success:true, updates: []} as PropagateWorkerReturn);
    return;
  }
  if (e.data.type == "propagateSelected") {
    let response: PropagateWorkerReturn = {
      success: false,
      updates: [],
    };
    const propagateList = e.data.propagateList;
    for (const {satelliteID, time} of propagateList) {
      const id = satIDMap.get(satelliteID);
      if (id == undefined) {
        response.updates.push({noradID:satelliteID, state:undefined});
        continue;
      };

      const propagationEpoch = new Date(time);

      const positionAndVelocity = propagate(satList[id], propagationEpoch);

      if (positionAndVelocity == null) {
        response.updates.push({noradID:satelliteID, state:undefined});
        continue;
      }
      
      const gmst = gstime(new Date(time));

      const ecefPos = eciToEcf(positionAndVelocity.position, gmst);
      const ecefVel = eciToEcf(positionAndVelocity.velocity, gmst);

      const latestSatellitePosition: ECEFState = {
        pos: ecefPos,
        vel: ecefVel,
        epoch: propagationEpoch.getTime(),
      };
      response.updates.push({noradID:satelliteID, state:latestSatellitePosition});
    }
    response.success = true;
    self.postMessage(response);
    return;
  }
  if (e.data.type == "propagateOrbits") {
    const orbits: Orbit[] = [];
    let response: PropagateWorkerReturn = {
      success: false,
      updates: [],
      orbits: orbits,
    };
    const orbitList = e.data.orbitList;
    for (const {satelliteID, time} of orbitList) {
      const id = satIDMap.get(satelliteID);
      if (id == undefined) continue;

      const period = 2 * Math.PI / satList[id].no * 60_000; //mean motion is in radians per minute

      const orbit: Orbit = {
        noradID: satelliteID,
        points: [],
        epoch: time,
      };
      for (let i = 0; i <= ORBIT_POINT_COUNT; i++) {
        //half of the revolution is before the time and half is after
        const propagationEpoch = new Date(time - period / 2 + period * i / ORBIT_POINT_COUNT);

        const positionAndVelocity = propagate(satList[id], propagationEpoch);

        if (positionAndVelocity == null) continue;

        orbit.points.push(positionAndVelocity.position);
      }
      orbits.push(orbit);
    }
    response.success = true;
    self.postMessage(response);
    return;
  }
  if (e.data.type == "estimateDecays") {
    const decays: {noradID: string; decayDate?: number}[] = [];
    let response: PropagateWorkerReturn = {
      success: false,
      updates: [],
      decays: decays,
    };
    const decayList = e.data.decayList;
    for (const {satelliteID, time} of decayList) {
      const id = satIDMap.get(satelliteID);
      if (id == undefined) continue;

      decays.push({noradID:satelliteID, decayDate:estimateDecayDate(satList[id], time)});
    }
    response.success = true;
    self.postMessage(response);
  }
};
