import type { OrbitType } from "../elset/orbitType";
import type { Country } from "./country";
import type { Mission } from "./mission";

export interface SatelliteFilter {
  orbit: Record<OrbitType, boolean>;
  country: Record<Country, boolean>;
  mission: Record<Mission, boolean>;
};
