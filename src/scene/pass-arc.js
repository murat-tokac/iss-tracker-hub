import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { altitudeToRadius, latLonToVector } from "./coords.js";

const COLOR = 0xffbf69;
const DRAW_SECONDS = 2.2;
const SIGHT_LINES = 14;

// The visible part of a pass, drawn where it will happen in the sky, with fine
// sight lines from the city and a bright dot that keeps travelling along it.
export function createPassArc() {
  const object = new Group();
  object.visible = false;
  const arc = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: COLOR, toneMapped: false }));
  const sight = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }),
  );
  const dot = new Mesh(new SphereGeometry(0.008, 16, 12), new MeshBasicMaterial({ color: 0xfff3dc, toneMapped: false }));
  object.add(arc, sight, dot);
  let curve = null;
  let age = 0;

  function set(city, track) {
    object.visible = Boolean(track?.length > 1);
    curve = null;
    if (!object.visible) return;
    const points = track.map(({ lat, lon, altKm }) => latLonToVector(lat, lon, altitudeToRadius(altKm)));
    const ground = latLonToVector(city.lat, city.lon, 1.002);
    curve = new CatmullRomCurve3(points);
    arc.geometry.dispose();
    arc.geometry = new TubeGeometry(curve, 96, 0.0024, 6);
    const lines = [];
    for (let i = 0; i <= SIGHT_LINES; i++) {
      lines.push(...ground.toArray(), ...curve.getPointAt(i / SIGHT_LINES).toArray());
    }
    sight.geometry.dispose();
    sight.geometry = new BufferGeometry();
    sight.geometry.setAttribute("position", new Float32BufferAttribute(lines, 3));
    age = -1.2; // let the camera arrive first
  }

  function update(deltaSeconds) {
    if (!curve) return;
    age += deltaSeconds;
    const drawn = Math.min(Math.max(age / DRAW_SECONDS, 0), 1);
    const total = arc.geometry.index.count;
    arc.geometry.setDrawRange(0, Math.floor((total / 36) * drawn) * 36);
    sight.geometry.setDrawRange(0, Math.floor((SIGHT_LINES + 1) * drawn) * 2);
    const progress = drawn < 1 ? drawn : ((age - DRAW_SECONDS) / 6 + 1) % 1;
    curve.getPointAt(progress, dot.position);
    dot.visible = age > 0;
  }

  // The middle of the picture: between the city and the path.
  function center(city, track) {
    const middle = latLonToVector(city.lat, city.lon);
    if (track?.length) {
      const peak = track[Math.floor(track.length / 2)];
      middle.lerp(latLonToVector(peak.lat, peak.lon, 1, new Vector3()), 0.45);
    }
    return middle.normalize();
  }

  return { object, set, update, center };
}
