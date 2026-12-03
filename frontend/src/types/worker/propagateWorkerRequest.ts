import type { Satellite } from "../satellite/satellite";


export interface PropagateWorkerSetElements {
  type: "setElements";
  satelliteList: Satellite[];
}

export interface PropagateWorkerPropagateSelected {
  type: "propagateSelected";
  propagateList: {
    satelliteID: string;
    time: number; //unix, milliseconds
  }[];
}

export interface PropagateWorkerPropagateOrbits {
  type: "propagateOrbits";
  orbitList: {
    satelliteID: string;
    time: number; //unix, milliseconds
  }[];
}

export interface PropagateWorkerEstimateDecays {
  type: "estimateDecays";
  decayList: {
    satelliteID: string;
    time: number; //unix, milliseconds
  }[];
}

export type PropagateWorkerRequest = PropagateWorkerSetElements | PropagateWorkerPropagateSelected | PropagateWorkerPropagateOrbits | PropagateWorkerEstimateDecays;
