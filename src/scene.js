import {
  ACESFilmicToneMapping,
  DirectionalLight,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createAtmosphere } from "./scene/atmosphere.js";
import { createCameraRig } from "./scene/camera-rig.js";
import { latLonToVector } from "./scene/coords.js";
import { disposeObject } from "./scene/dispose.js";
import { createEarth } from "./scene/earth.js";
import { createOrbitLine } from "./scene/orbit-line.js";
import { createPin } from "./scene/pin.js";
import { createStars } from "./scene/stars.js";
import { createStation, sunlitFraction } from "./scene/station.js";

const MAX_PIXEL_RATIO = 2;
const SUN_INTENSITY = 3;
const MODEL_URL = `${import.meta.env.BASE_URL}models/iss.glb`;

export function createScene(container, { orbit, sunPosition }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch (error) {
    return createUnavailableScene(error);
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.domElement.style.display = "block";
  container.append(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.01, 200);
  // Earth, atmosphere and light all read this one vector, updated every frame.
  const sunDirection = new Vector3(1, 0, 0);
  const sunLight = new DirectionalLight(0xffffff, SUN_INTENSITY);

  const stars = createStars();
  const earth = createEarth({
    anisotropy: Math.min(renderer.capabilities.getMaxAnisotropy(), 8),
    sunDirection,
  });
  const atmosphere = createAtmosphere(sunDirection);
  const orbitLine = createOrbitLine(orbit);
  const station = createStation(orbit);
  const pin = createPin();
  scene.add(
    sunLight,
    stars.object,
    earth.object,
    atmosphere.object,
    orbitLine.object,
    station.object,
    pin.object,
  );
  let environment = createEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.1;

  const rig = createCameraRig(camera, renderer.domElement);
  station.load(MODEL_URL).catch(() => {
    // Without the model the bright marker keeps showing the station.
  });

  let started = false;
  let disposed = false;
  let contextLost = false;
  let lastFrameTime = 0;

  function updateSun(date) {
    const sun = sunPosition(date);
    latLonToVector(sun.lat, sun.lon, 1, sunDirection);
    sunLight.position.copy(sunDirection);
  }

  function renderFrame(time) {
    const deltaSeconds = Math.min((time - lastFrameTime) / 1000, 0.1);
    lastFrameTime = time;
    const now = new Date();
    updateSun(now);
    station.update(now, camera.position);
    sunLight.intensity = SUN_INTENSITY * sunlitFraction(station.position, sunDirection);
    orbitLine.update(now);
    rig.update(deltaSeconds, time, station, sunDirection);
    renderer.render(scene, camera);
  }

  // Runs the loop only while it is useful: loaded, visible and with a GL context.
  function syncLoop() {
    const shouldRun = started && !disposed && !contextLost && !document.hidden;
    if (shouldRun) lastFrameTime = performance.now();
    renderer.setAnimationLoop(shouldRun ? renderFrame : null);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(width, height);
    stars.setPixelRatio(renderer.getPixelRatio());
    rig.resize(width, height);
  }

  // three.js restores its own resources; only the generated environment
  // map lived in a render target and must be rebuilt.
  function handleContextLost() {
    contextLost = true;
    syncLoop();
  }

  function handleContextRestored() {
    contextLost = false;
    environment.dispose();
    environment = createEnvironment(renderer);
    scene.environment = environment.texture;
    syncLoop();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  document.addEventListener("visibilitychange", syncLoop);
  renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", handleContextRestored);

  const ready = (async () => {
    await earth.loaded;
    await renderer.compileAsync(scene, camera);
    if (disposed) return;
    started = true;
    rig.startIntro();
    renderFrame(performance.now());
    syncLoop();
  })();

  function dispose() {
    if (disposed) return;
    disposed = true;
    syncLoop();
    resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", syncLoop);
    renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", handleContextRestored);
    rig.dispose();
    station.dispose();
    disposeObject(scene);
    environment.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    ready,
    setObserver: (location) => pin.setLocation(location),
    resetView: () => rig.reset(),
    dispose,
  };
}

// Soft studio reflections so the station's metal parts are not black.
function createEnvironment(renderer) {
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = generator.fromScene(room, 0.04);
  room.dispose();
  generator.dispose();
  return target;
}

function createUnavailableScene(error) {
  const doNothing = () => {};
  return { ready: Promise.reject(error), setObserver: doNothing, resetView: doNothing, dispose: doNothing };
}
