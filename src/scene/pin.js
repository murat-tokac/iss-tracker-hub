import {
  AdditiveBlending,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import { latLonToVector } from "./coords.js";
import { createGlowTexture } from "./glow-texture.js";

const PIN_COLOR = 0xffd18a;
const STEM_HEIGHT = 0.035;
// Lifted slightly above the surface so the ring does not flicker into the Earth.
const SURFACE_RADIUS = 1.002;
const LOCAL_UP = new Vector3(0, 1, 0);

// A thin stem with a soft glowing head and a ring on the ground.
// Unlit, so it stays visible on the night side.
export function createPin() {
  const object = new Group();
  object.visible = false;

  const stem = new Mesh(
    new CylinderGeometry(0.0009, 0.0009, STEM_HEIGHT, 6),
    new MeshBasicMaterial({ color: PIN_COLOR, transparent: true, opacity: 0.8, toneMapped: false }),
  );
  stem.position.y = STEM_HEIGHT / 2;

  const ring = new Mesh(
    new RingGeometry(0.007, 0.0095, 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: PIN_COLOR,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  const head = new Sprite(new SpriteMaterial({
    map: createGlowTexture(),
    color: PIN_COLOR,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  head.position.y = STEM_HEIGHT;
  head.scale.setScalar(0.03);

  object.add(stem, ring, head);

  function setLocation(location) {
    object.visible = Boolean(location);
    if (!location) return;
    latLonToVector(location.lat, location.lon, SURFACE_RADIUS, object.position);
    const surfaceUp = object.position.clone().normalize();
    object.quaternion.setFromUnitVectors(LOCAL_UP, surfaceUp);
  }

  return { object, setLocation };
}
