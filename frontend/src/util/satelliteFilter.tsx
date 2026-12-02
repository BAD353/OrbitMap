import type { Satellite } from "../types/satellite/satellite";
import type { SatelliteFilter } from "../types/satellite/satelliteFilter";
import type { SatelliteCounts } from "../types/satellite/satelliteCounts";
import type { FilterCategory } from "../types/satellite/filterCategory";
import { getCountries, getCountry, getCountryColor } from "./countryClassification";
import { getMission, missionColors } from "./missionClassification";
import { getOrbitType, orbitColors } from "./orbitClassification";

const UNKNOWN_COLOR: string = "#777777";

export function getDefaultSatelliteFilter(satellites: Satellite[]): SatelliteFilter {
  const filter: SatelliteFilter = {
    orbit: {
      "LEO": true,
      "MEO": true,
      "HEO": true,
      "GEO": true,
      "NEO": true,
    },
    country: {},
    mission: {
      "STARLINK": true,
      "ONEWEB": true,
      "KUIPER": true,
      "QIANFAN": true,
      "HULIANWANG": true,
      "IRIDIUM": true,
      "GLOBALSTAR": true,
      "NAVSTAR": true,
      "GLONASS": true,
      "BEIDOU": true,
      "GALILEO": true,
      "OTHER": true,
    },
  };
  for (const country of getCountries(satellites)) {
    filter.country[country] = true;
  }
  return filter;
}

export function isSatelliteShown(satellite: Satellite, filter: SatelliteFilter): boolean {
  if (satellite.latestElset && !filter.orbit[getOrbitType(satellite.latestElset)]) return false;
  if (!filter.country[getCountry(satellite)]) return false;
  if (!filter.mission[getMission(satellite.info)]) return false;
  return true;
}

export function getSatelliteColor(satellite: Satellite, colorMode: FilterCategory): string {
  if (colorMode === "country") return getCountryColor(getCountry(satellite));
  if (colorMode === "mission") return missionColors[getMission(satellite.info)];
  if (!satellite.latestElset) return UNKNOWN_COLOR;
  return orbitColors[getOrbitType(satellite.latestElset)];
}

export function countSatellites(satellites: Satellite[]): SatelliteCounts {
  const counts: SatelliteCounts = {
    total: satellites.length,
    orbit: {"LEO": 0, "MEO": 0, "HEO": 0, "GEO": 0, "NEO": 0},
    country: {},
    mission: {
      "STARLINK": 0,
      "ONEWEB": 0,
      "KUIPER": 0,
      "QIANFAN": 0,
      "HULIANWANG": 0,
      "IRIDIUM": 0,
      "GLOBALSTAR": 0,
      "NAVSTAR": 0,
      "GLONASS": 0,
      "BEIDOU": 0,
      "GALILEO": 0,
      "OTHER": 0,
    },
  };
  for (const satellite of satellites) {
    if (satellite.latestElset) counts.orbit[getOrbitType(satellite.latestElset)]++;
    const country = getCountry(satellite);
    counts.country[country] = (counts.country[country] ?? 0) + 1;
    counts.mission[getMission(satellite.info)]++;
  }
  return counts;
}
