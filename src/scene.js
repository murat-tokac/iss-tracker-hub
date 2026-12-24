import {
  ACESFilmicToneMapping,
  Color,
  MathUtils,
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
import { lookPoint } from "./scene/detail.js";
import { createEarth } from "./scene/earth.js";
import { createOrbitLine } from "./scene/orbit-line.js";
import { createPassArc } from "./scene/pass-arc.js";
import { createPin } from "./scene/pin.js";
import { createStars } from "./scene/stars.js";
import { createStation, sunlitFraction } from "./scene/station.js";
import { createSun } from "./scene/sun.js";

const MAX_PIXEL_RATIO = 2;
// Fast screens ask for up to 240 frames a second; this keeps it near 60 to 80.
const MIN_FRAME_MS = 12;
// When frames stay slower than this, the picture is drawn with fewer pixels instead.
// Phones saving battery run at 30 frames (33 ms) on purpose, which must not count as slow.
const SLOW_FRAME_MS = 40;
const FRAMES_PER_CHECK = 60;
const SUN_INTENSITY = 3;
const MODEL_URL = `${import.meta.env.BASE_URL}models/iss.glb`;

export function createScene(container, { orbit, sunPosition, clock, onFree }) {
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
  const camera = new PerspectiveCamera(35, 1, 0.004, 200);
  // Earth, atmosphere and light all read this one vector, updated every frame.
  const sunDirection = new Vector3(1, 0, 0);
  const sunLight = new DirectionalLight(0xffffff, SUN_INTENSITY);

  const stars = createStars();
  const small = Math.max(container.clientWidth, container.clientHeight) < 1000;
  const earth = createEarth({
    small,
    anisotropy: Math.min(renderer.capabilities.getMaxAnisotropy(), 8),
    sunDirection,
  });
  const atmosphere = createAtmosphere(sunDirection);
  const orbitLine = createOrbitLine(orbit);
  const station = createStation(orbit);
  const pin = createPin();
  const sun = createSun(sunDirection);
  const passArc = createPassArc();
  scene.add(
    sunLight,
    stars.object,
    earth.object,
    atmosphere.object,
    orbitLine.object,
    station.object,
    pin.object,
    sun.object,
    passArc.object,
  );
  let environment = createEnvironment(renderer);
  scene.environment = environment.texture;

  const rig = createCameraRig(camera, renderer.domElement, { onFree });
  station.load(MODEL_URL).catch(() => {
    // Without the model the bright marker keeps showing the station.
  });

  const saveData = navigator.connection?.saveData === true;
  let started = false;
  let disposed = false;
  let contextLost = false;
  let lastFrameTime = 0;
  let pixelRatioLimit = MAX_PIXEL_RATIO;
  let slowness = 0;
  let frames = 0;

  function updateSun(date) {
    const { lat, lon } = sunPosition(date);
    latLonToVector(lat, lon, 1, sunDirection);
    sunLight.position.copy(sunDirection);
    sun.update();
  }

  function adaptResolution(frameMs) {
    slowness += Math.min(frameMs, 100);
    frames += 1;
    if (frames < FRAMES_PER_CHECK) return;
    if (slowness / frames > SLOW_FRAME_MS && renderer.getPixelRatio() > 1) {
      pixelRatioLimit = Math.max(1, renderer.getPixelRatio() * 0.75);
      resize();
    }
    slowness = 0;
    frames = 0;
  }

  function onAnimationFrame(time) {
    const elapsed = time - lastFrameTime;
    if (elapsed < MIN_FRAME_MS) return;
    adaptResolution(elapsed);
    renderFrame(time);
  }

  function renderFrame(time) {
    const deltaSeconds = Math.min((time - lastFrameTime) / 1000, 0.1);
    lastFrameTime = time;
    const now = clock.now();
    updateSun(now);
    station.update(now, camera.position);
    const sunlit = sunlitFraction(station.position, sunDirection);
    sunLight.intensity = SUN_INTENSITY * (0.12 + 0.88 * sunlit);
    // In sunlight less fill gives the station contrast against bright clouds.
    scene.environmentIntensity = 1.3 - 0.55 * sunlit;
    station.setGlow(1 - 0.85 * sunlit);
    orbitLine.update(now);
    earth.update(deltaSeconds, rig.clouds);
    passArc.update(deltaSeconds);
    rig.update(deltaSeconds, time, station, sunDirection, clock.replaying);
    const stationScale = rig.insideStation ? 0 : rig.stationScale;
    station.object.visible = stationScale > 0.01;
    station.object.scale.setScalar(Math.max(stationScale, 0.01));
    orbitLine.object.visible = stationScale > 0.4;
    if (!clock.replaying && !saveData) earth.updateDetail(camera, rig.detailSpan, time);
    renderer.render(scene, camera);
  }

  // Runs the loop only while it is useful: loaded, visible and with a GL context.
  function syncLoop() {
    const shouldRun = started && !disposed && !contextLost && !document.hidden;
    if (shouldRun) lastFrameTime = performance.now();
    renderer.setAnimationLoop(shouldRun ? onAnimationFrame : null);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatioLimit));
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
    renderFrame(performance.now());
    syncLoop();
    container.classList.add("ready");
    earth.loadClouds().catch(() => {
      // Without the cloud service the sky is simply clear.
    });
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
    earth.dispose();
    station.dispose();
    disposeObject(scene);
    environment.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    ready,
    setObserver: (location) => pin.setLocation(location),
    // Flies to a city and draws the pass above it.
    showPass(city, track, label) {
      pin.setLabel(label);
      passArc.set(city, track);
      rig.setFocus(passArc.center(city, track));
    },
    hidePass() {
      pin.setLabel(null);
      passArc.set(null, null);
      rig.setFocus(null);
    },
    follow: () => rig.follow(),
    setCovered: (covered) => rig.setCovered(covered),
    setView: (view) => rig.setView(view),
    explore({ lat, lon, height }) {
      rig.explore(latLonToVector(lat, lon, 1, new Vector3()), height);
    },
    // The place in the middle of the view while the visitor explores, otherwise null.
    lookingAt() {
      if (!rig.free) return null;
      const { x, y, z } = lookPoint(camera, new Vector3());
      return {
        lat: MathUtils.radToDeg(Math.asin(y)),
        lon: MathUtils.radToDeg(Math.atan2(-z, x)),
        flying: rig.flying,
      };
    },
    // How much sunlight reaches the station, 0 to 1.
    sunlight: () => sunlitFraction(station.position, sunDirection),
    setTheme(light) {
      scene.background = light ? new Color(0xc9dcec) : null;
      atmosphere.setStrength(light ? 0.4 : 1);
      stars.object.visible = !light;
      sun.object.visible = !light;
      orbitLine.setColor(light ? 0x1d3a5c : 0xdbe8ff);
    },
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
  return { ready: Promise.reject(error), dispose() {} };
}
