import type { Mission } from "../types/satellite/mission";
import type { SatelliteInfo } from "../types/satellite/satelliteInfo";

export const missionNames: Record<Mission, string> = {
  "STARLINK": "Starlink",
  "ONEWEB": "OneWeb",
  "KUIPER": "Kuiper",
  "QIANFAN": "Qianfan",
  "HULIANWANG": "Guowang",
  "IRIDIUM": "Iridium",
  "GLOBALSTAR": "Globalstar",
  "NAVSTAR": "GPS",
  "GLONASS": "GLONASS",
  "BEIDOU": "BeiDou",
  "GALILEO": "Galileo",
  "OTHER": "Other",
};

export const missionColors: Record<Mission, string> = {
  "STARLINK": "#3B82F6",
  "ONEWEB": "#EF4444",
  "KUIPER": "#F97316",
  "QIANFAN": "#ffe600",
  "HULIANWANG": "#EC4899",
  "IRIDIUM": "#06B6D4",
  "GLOBALSTAR": "#A855F7",
  "NAVSTAR": "#22C55E",
  "GLONASS": "#FFFFFF",
  "BEIDOU": "#84CC16",
  "GALILEO": "#FDBA74",
  "OTHER": "#777777",
};

export const missions: Mission[] = [
  "STARLINK",
  "ONEWEB",
  "KUIPER",
  "QIANFAN",
  "HULIANWANG",
  "IRIDIUM",
  "GLOBALSTAR",
  "NAVSTAR",
  "GLONASS",
  "BEIDOU",
  "GALILEO",
  "OTHER",
];

export function getMission(info: SatelliteInfo): Mission {
  if (!info.name) return "OTHER";
  for (const mission of missions) {
    if (info.name.includes(mission)) return mission; //e.g. "STARLINK-1008", "COSMOS 2457 (GLONASS)"
  }
  return "OTHER";
}
