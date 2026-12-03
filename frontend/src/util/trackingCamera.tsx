import { Cartesian3, Ellipsoid, Math as CesiumMath, Matrix3, Quaternion } from "cesium";

const EARTH_ROTATION_RATE: number = 7.2921159e-5; //radians per second
const EARTH_RADIUS: number = Ellipsoid.WGS84.maximumRadius;

const CAMERA_DISTANCE: number = 200_000;
const HORIZON_ABOVE_CENTER: number = CesiumMath.toRadians(12);
const MIN_ANGLE_FROM_NADIR: number = CesiumMath.toRadians(2);

const upScratch = new Cartesian3();
const forwardScratch = new Cartesian3();
const leftScratch = new Cartesian3();
const radialScratch = new Cartesian3();
const rotationScratch = new Matrix3();

//the frame the tracking camera moves in: x is forward (along the orbit), y is to the left, z is up (away from Earth)
export function getTrackingOrientation(
  position: Cartesian3,
  velocity: Cartesian3,
  result?: Quaternion,
): Quaternion | undefined {
  const up = Cartesian3.normalize(position, upScratch);

  //ECEF rotates with the Earth, so add the rotation back, otherwise geostationary satellites have no direction
  const forward = forwardScratch;
  forward.x = velocity.x - EARTH_ROTATION_RATE * position.y;
  forward.y = velocity.y + EARTH_ROTATION_RATE * position.x;
  forward.z = velocity.z;

  //remove the vertical part, so that the frame stays level with the ground on elliptical orbits
  const radial = Cartesian3.multiplyByScalar(up, Cartesian3.dot(forward, up), radialScratch);
  Cartesian3.subtract(forward, radial, forward);
  if (Cartesian3.magnitude(forward) < CesiumMath.EPSILON7) return undefined;
  Cartesian3.normalize(forward, forward);

  const left = Cartesian3.cross(up, forward, leftScratch);

  Matrix3.setColumn(rotationScratch, 0, forward, rotationScratch);
  Matrix3.setColumn(rotationScratch, 1, left, rotationScratch);
  Matrix3.setColumn(rotationScratch, 2, up, rotationScratch);
  return Quaternion.fromRotationMatrix(rotationScratch, result);
}

//where the camera starts in the tracking frame: behind and above the satellite, looking down at the Earth
export function getTrackingViewFrom(position: Cartesian3, result?: Cartesian3): Cartesian3 {
  //the angle between straight down and the horizon, the higher the orbit the smaller it is
  const horizonAngle = Math.asin(Math.min(1, EARTH_RADIUS / Cartesian3.magnitude(position)));

  //look a bit below the horizon, so low orbits get a 3rd person view and high orbits get a top down view
  const angleFromNadir = Math.max(horizonAngle - HORIZON_ABOVE_CENTER, MIN_ANGLE_FROM_NADIR);

  if (!result) result = new Cartesian3();
  result.x = -Math.sin(angleFromNadir) * CAMERA_DISTANCE;
  result.y = 0;
  result.z = Math.cos(angleFromNadir) * CAMERA_DISTANCE;
  return result;
}
