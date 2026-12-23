import { MathUtils, Vector3 } from "three";

export const EARTH_RADIUS_KM = 6371;

// Earth-fixed frame shared by every object in the scene (Earth radius = 1).
// It matches THREE.SphereGeometry with an equirectangular texture: u = 0 is
// longitude -180°, u = 0.5 the prime meridian, v = 1 the North Pole.
// Putting those UVs into SphereGeometry's vertex formula gives:
//   lon 0°   -> +X,  lon 90°E -> -Z,  North Pole -> +Y.
export function latLonToVector(lat, lon, radius = 1, target = new Vector3()) {
  const latRad = MathUtils.degToRad(lat);
  const lonRad = MathUtils.degToRad(lon);
  const ringRadius = radius * Math.cos(latRad);
  return target.set(
    ringRadius * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -ringRadius * Math.sin(lonRad),
  );
}

export function altitudeToRadius(altKm) {
  return 1 + altKm / EARTH_RADIUS_KM;
}
