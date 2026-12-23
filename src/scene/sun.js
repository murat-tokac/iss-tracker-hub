import { AdditiveBlending, Group, Sprite, SpriteMaterial } from "three";
import { createGlowTexture } from "./glow-texture.js";

const DISTANCE = 80; // in front of the stars, behind everything else

// A small white disc inside a wide warm glare. The Earth hides it when it is behind.
export function createSun(sunDirection) {
  const object = new Group();
  const texture = createGlowTexture();
  object.add(createSprite(texture, 0xff9d52, 0.55, 30), createSprite(texture, 0xffd9a0, 1, 11), createSprite(texture, 0xffffff, 1, 6));
  return {
    object,
    update: () => object.position.copy(sunDirection).multiplyScalar(DISTANCE),
  };
}

function createSprite(texture, color, opacity, scale) {
  const sprite = new Sprite(new SpriteMaterial({
    map: texture,
    color,
    opacity,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  sprite.scale.setScalar(scale);
  return sprite;
}
