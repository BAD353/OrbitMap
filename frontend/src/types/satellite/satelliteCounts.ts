import type { OrbitType } from "../elset/orbitType";
import type { Country } from "./country";
import type { Mission } from "./mission";

export interface SatelliteCounts {
  total: number;
  orbit: Record<OrbitType, number>;
  country: Record<Country, number>;
  mission: Record<Mission, number>;
};
