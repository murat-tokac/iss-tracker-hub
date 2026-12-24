import { ClampToEdgeWrapping, SRGBColorSpace, TextureLoader, Vector3, Vector4 } from "three";

// Sharper satellite pictures of the part of the Earth in view, from NASA's GIBS map service.
const SERVICE = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi";
const DAY_LAYER = "BlueMarble_NextGeneration";
const NIGHT_LAYER = "VIIRS_Black_Marble";
const RETRY_MS = 15_000;
const STEADY_MS = 350; // nothing is asked for while the camera flies past
const BASE_PIXELS_PER_DEGREE = 4096 / 360; // of the photo that covers the whole Earth

// Keeps one square patch of detail under the view and moves it along when the view leaves it.
export function createDetail(uniforms, { small, anisotropy }) {
  const loader = new TextureLoader();
  const size = small ? 1024 : 2048;
  const point = new Vector3();
  let shown = 0; // number of the request on screen
  let sent = 0;
  let patch = null; // the newest patch asked for
  let candidate = null;
  let steadySince = 0;
  let waitUntil = 0;
  let disposed = false;

  function load(layer, box) {
    const query = new URLSearchParams({
      SERVICE: "WMS",
      VERSION: "1.1.1",
      REQUEST: "GetMap",
      SRS: "EPSG:4326",
      STYLES: "",
      FORMAT: "image/jpeg",
      LAYERS: layer,
      BBOX: [box.west, box.south, box.west + box.width, box.south + box.height].join(","),
      WIDTH: size,
      HEIGHT: size,
    });
    return loader.loadAsync(`${SERVICE}?${query}`);
  }

  async function replace(next) {
    const number = ++sent;
    patch = next;
    try {
      const textures = await Promise.all([load(DAY_LAYER, next), load(NIGHT_LAYER, next)]);
      if (disposed || number < shown) {
        for (const texture of textures) texture.dispose();
        return;
      }
      for (const texture of textures) {
        texture.colorSpace = SRGBColorSpace;
        texture.wrapS = ClampToEdgeWrapping;
        texture.anisotropy = anisotropy;
      }
      uniforms.detailDay.value?.dispose();
      uniforms.detailNight.value?.dispose();
      [uniforms.detailDay.value, uniforms.detailNight.value] = textures;
      uniforms.detailBox.value.set(
        (next.west + 180) / 360, (next.south + 90) / 180, next.width / 360, next.height / 180,
      );
      uniforms.detailLod.value = Math.max(0, Math.log2(size / next.height / BASE_PIXELS_PER_DEGREE)) + 0.5;
      uniforms.detailAmount.value = 1;
      shown = number;
    } catch {
      // The softer photo stays until the service answers.
      waitUntil = performance.now() + RETRY_MS;
      if (number === sent) patch = null;
    }
  }

  return {
    // `span` is the height of the wanted patch in degrees.
    update(camera, span, now) {
      if (now < waitUntil) return;
      lookPoint(camera, point);
      const next = boxAround(point, span);
      if (patch && isGoodEnough(patch, next)) return;
      if (!candidate || !isGoodEnough(candidate, next, 0.05)) {
        candidate = next;
        steadySince = now;
      } else if (now - steadySince > STEADY_MS) {
        replace(next);
      }
    },
    dispose() {
      disposed = true;
    },
  };
}

const ray = new Vector3();

// Where the middle of the view meets the ground, or the ground nearest to that line.
export function lookPoint(camera, target) {
  camera.getWorldDirection(ray);
  const along = -camera.position.dot(ray);
  const missed = camera.position.lengthSq() - along * along;
  const distance = missed < 1 ? along - Math.sqrt(1 - missed) : along;
  return target.copy(camera.position).addScaledVector(ray, distance).normalize();
}

function boxAround(point, span) {
  const limit = 89 - span / 2;
  const lat = Math.max(-limit, Math.min(limit, (Math.asin(point.y) * 180) / Math.PI));
  const lon = (Math.atan2(-point.z, point.x) * 180) / Math.PI;
  const width = Math.min(span / Math.cos((Math.min(Math.abs(lat), 70) * Math.PI) / 180), 150);
  // The service cannot cross the date line, so the patch stops there.
  const west = Math.max(-180, Math.min(180 - width, lon - width / 2));
  return { west, south: lat - span / 2, width, height: span, lat, lon: west + width / 2 };
}

function isGoodEnough(patch, next, slack = 0.22) {
  const ratio = next.height / patch.height;
  return (
    ratio < 1.5 &&
    ratio > 0.6 &&
    Math.abs(next.lat - patch.lat) < patch.height * slack &&
    Math.abs(next.lon - patch.lon) < patch.width * slack
  );
}

export function detailUniforms() {
  return {
    detailDay: { value: null },
    detailNight: { value: null },
    detailBox: { value: new Vector4(0, 0, 1, 1) },
    detailLod: { value: 0 },
    detailAmount: { value: 0 },
  };
}
