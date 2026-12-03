import type { ECEFState } from "../coordinates/ecef";
import type { Orbit } from "../orbit/orbit";

export interface PropagateWorkerReturn {
  success: boolean;
  updates: {
    noradID: string;
    state?: ECEFState;
  }[];
  orbits?: Orbit[];
  decays?: {
    noradID: string;
    decayDate?: number; //unix, milliseconds, undefined if it doesn't decay soon enough
  }[];
}