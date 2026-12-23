import {
  AdditiveBlending,
  Box3,
  Group,
  MathUtils,
  Matrix4,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { altitudeToRadius, latLonToVector } from "./coords.js";
import { disposeObject } from "./dispose.js";
import { createGlowTexture } from "./glow-texture.js";

// At true scale (about 109 m) the station would be invisible. 0.25 Earth radii
// (about 1600 km) makes it the subject of the picture.
const MODEL_SIZE = 0.25;
const GLOW_OPACITY = 0.3;
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

export function createStation(orbit) {
  const object = new Group();
  const forward = new Vector3();
  const nextPosition = new Vector3();
  const up = new Vector3();
  const side = new Vector3();
  const basis = new Matrix4();
  const glowTexture = createGlowTexture();
  const glow = createSprite(glowTexture, 0xbcd6ff, GLOW_OPACITY, 0.2);
  const marker = createSprite(glowTexture, 0xfff6e8, 1, 0.035);
  object.add(glow, marker);
  let disposed = false;
  let glowLevel = 1;

  async function load(url) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    if (disposed) {
      disposeObject(gltf.scene);
      return;
    }
    object.add(normaliseModel(gltf.scene));
    marker.visible = false;
  }

  // Recomputed from the orbit every frame, so the station is never interpolated.
  function update(date, cameraPosition) {
    const now = orbit.at(date);
    const next = orbit.at(new Date(date.getTime() + 1000));
    latLonToVector(now.lat, now.lon, altitudeToRadius(now.altKm), object.position);
    latLonToVector(next.lat, next.lon, altitudeToRadius(next.altKm), nextPosition);

    up.copy(object.position).normalize();
    forward.subVectors(nextPosition, object.position).projectOnPlane(up).normalize();
    side.crossVectors(up, forward);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, forward));

    // Fade the glow when the camera comes close, so it does not hide the model.
    const distance = cameraPosition.distanceTo(object.position);
    glow.material.opacity = GLOW_OPACITY * glowLevel * MathUtils.smoothstep(distance, 0.2, 1.2);
  }

  function dispose() {
    disposed = true;
    disposeObject(object);
  }

  return { object, position: object.position, forward, load, update, dispose, setGlow: (level) => (glowLevel = level) };
}

// 1 in sunlight, 0 inside the Earth's shadow (treated as a cylinder behind it),
// with a short soft edge.
export function sunlitFraction(position, sunDirection) {
  const along = position.dot(sunDirection);
  if (along > 0) return 1;
  const distanceFromAxis = Math.sqrt(Math.max(position.lengthSq() - along * along, 0));
  return MathUtils.smoothstep(distanceFromAxis, 0.98, 1.02);
}

function createSprite(texture, color, opacity, scale) {
  const material = new SpriteMaterial({
    map: texture,
    color,
    opacity,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new Sprite(material);
  sprite.scale.setScalar(scale);
  return sprite;
}

// Centres and scales the model, then turns it so its longest side (the truss)
// lies across the direction of travel (local X), its shortest side points up
// (local Y) and the remaining side (the modules) points forward (local Z).
// Using the bounding box avoids depending on how the file was authored.
function normaliseModel(model) {
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  model.position.sub(box.getCenter(new Vector3()));

  const order = [0, 1, 2].sort((a, b) => size.getComponent(b) - size.getComponent(a));
  const longest = AXES[order[0]];
  const shortest = AXES[order[2]];
  const third = new Vector3().crossVectors(longest, shortest);
  // This basis maps local axes onto the model's axes; its transpose undoes that.
  const alignment = new Matrix4().makeBasis(longest, shortest, third).transpose();

  const holder = new Group();
  holder.quaternion.setFromRotationMatrix(alignment);
  holder.scale.setScalar(MODEL_SIZE / size.getComponent(order[0]));
  holder.add(model);
  return holder;
}
