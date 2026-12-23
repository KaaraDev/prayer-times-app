// Directions and distances on the globe, for the Qibla: the initial great-circle
// bearing (degrees clockwise from north) and the distance between two points.
// Used by the compass on /moscheefuehrungen and the compass in the 3D view on
// /hajj. Geislingen's coordinates are the town's, well within a degree of the
// mosque itself.

export const GEISLINGEN = { lat: 48.6244, lng: 9.8306 };
export const KAABA = { lat: 21.4225, lng: 39.8262 };

const rad = deg => (deg * Math.PI) / 180;

export function bearingBetween(from, to) {
  const φ1 = rad(from.lat), φ2 = rad(to.lat), Δλ = rad(to.lng - from.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function distanceKm(from, to) {
  const φ1 = rad(from.lat), φ2 = rad(to.lat), Δλ = rad(to.lng - from.lng);
  const a = Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** The prayer direction from Geislingen, rounded for display: whole degrees, tens of kilometres. */
export const QIBLA_FROM_GEISLINGEN = {
  bearing: Math.round(bearingBetween(GEISLINGEN, KAABA)),
  km: Math.round(distanceKm(GEISLINGEN, KAABA) / 10) * 10
};
