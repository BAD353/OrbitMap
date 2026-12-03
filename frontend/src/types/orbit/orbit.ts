import type { ECIPosition } from "../coordinates/eci";

export interface Orbit {
  noradID: string;
  points: ECIPosition[]; //one revolution, kilometers
  epoch: number; //unix, milliseconds
}
