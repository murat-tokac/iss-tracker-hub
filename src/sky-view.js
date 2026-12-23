const SVG_NS = "http://www.w3.org/2000/svg";
const WIDTH = 320;
const HEIGHT = 190;
const HORIZON_Y = 158;
const TOP_Y = 14;
const EDGE_MARGIN = 24;
const TAIL_GAP = 105;

const SILHOUETTE_PATH =
  "M0 158.5 L0 154 Q22 150 42 155 " +
  "L44 152 L43 152 L46 147 L49 152 L48 152 L50 155 " +
  "L52 153 L54 150 L56 153 L58 155 " +
  "Q76 157 92 154 " +
  "L94 154 L94 148 L103 148 L103 154 " +
  "L105 154 L105 144 L114 144 L114 153 " +
  "L116 153 L116 149 L120.5 146 L125 149 L125 154 " +
  "Q158 150 192 155 " +
  "L195 155 Q195 149 199 149 Q203 149 203 155 " +
  "L206 155 L208 151 L207 151 L210 146 L213 151 L212 151 L214 155 " +
  "Q232 157 248 154 " +
  "L250 154 L250 149 L254 147 L258 149 L258 154 " +
  "L260 154 L260 146 L268 146 L268 153 " +
  "L271 153 L273 149 L275 153 " +
  "Q298 150 320 154 L320 158.5 Z";

let instanceCounter = 0;

function fmt(value) {
  return Number(value.toFixed(2));
}

function el(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, String(value));
    }
  }
  return node;
}

function buildStars(count) {
  const stars = [];
  let state = 0x51a7c3d1;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = 0; i < count; i += 1) {
    const cx = 4 + next() * (WIDTH - 8);
    const cy = 5 + next() * (HORIZON_Y - 24);
    const r = 0.55 + next() * 0.75;
    const opacity = (0.28 + next() * 0.62) * (1 - (cy / HORIZON_Y) * 0.45);
    stars.push({ cx: fmt(cx), cy: fmt(cy), r: fmt(r), opacity: fmt(opacity) });
  }
  return stars;
}

const STARS = buildStars(40);

function unwrapAzimuths(track) {
  const unwrapped = [track[0].azimuth];
  for (let i = 1; i < track.length; i += 1) {
    const prev = unwrapped[i - 1];
    // Signed shortest angular step keeps paths continuous across 360/0.
    const delta = ((((track[i].azimuth - prev + 180) % 360) + 360) % 360) - 180;
    unwrapped.push(prev + delta);
  }
  return unwrapped;
}

function buildCurvePath(points) {
  const parts = [`M${fmt(points[0].x)} ${fmt(points[0].y)}`];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    parts.push(
      `C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(p2.x)} ${fmt(p2.y)}`
    );
  }
  return parts.join(" ");
}

function estimateLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return length;
}

function endTangentAngle(points) {
  const end = points[points.length - 1];
  for (let i = points.length - 2; i >= 0; i -= 1) {
    const dx = end.x - points[i].x;
    const dy = end.y - points[i].y;
    if (Math.hypot(dx, dy) > 0.5) {
      return (Math.atan2(dy, dx) * 180) / Math.PI;
    }
  }
  return 0;
}

function createTailLayer(pathD, tailUnits, stroke, opacity, width) {
  // Keep dashoffset positive across the cycle while staying synced with paced animateMotion.
  const fromOffset = TAIL_GAP + 2 * tailUnits;
  const toOffset = fromOffset - 100;
  const tail = el("path", {
    d: pathD,
    fill: "none",
    pathLength: "100",
    stroke,
    "stroke-opacity": opacity,
    "stroke-width": width,
    "stroke-linecap": "round",
    "stroke-dasharray": `${fmt(tailUnits)} ${TAIL_GAP}`,
    "stroke-dashoffset": fmt(fromOffset),
  });
  tail.append(
    el("animate", {
      attributeName: "stroke-dashoffset",
      from: fmt(fromOffset),
      to: fmt(toOffset),
      dur: "4s",
      repeatCount: "indefinite",
    })
  );
  return tail;
}

export function createSkyView(track, labels) {
  instanceCounter += 1;
  const prefix = `sky-view-${instanceCounter}`;
  const skyGradId = `${prefix}-sky`;
  const haloGradId = `${prefix}-halo`;
  const trackId = `${prefix}-track`;

  const azimuths = unwrapAzimuths(track);
  const minAz = Math.min(...azimuths);
  const maxAz = Math.max(...azimuths);
  const windowWidth = Math.max(maxAz - minAz + 50, 130);
  const azLeft = (minAz + maxAz) / 2 - windowWidth / 2;
  const azRight = azLeft + windowWidth;

  let peakIndex = 0;
  for (let i = 1; i < track.length; i += 1) {
    if (track[i].elevation > track[peakIndex].elevation) {
      peakIndex = i;
    }
  }
  const peakEl = track[peakIndex].elevation;
  const maxEl = Math.min(90, Math.max(45, peakEl + 12));

  const azToX = (az) => ((az - azLeft) / windowWidth) * WIDTH;
  const elToY = (elevation) => HORIZON_Y - (elevation / maxEl) * (HORIZON_Y - TOP_Y);

  const points = track.map((point, index) => ({
    x: azToX(azimuths[index]),
    y: elToY(point.elevation),
  }));
  const pathD = buildCurvePath(points);

  const svg = el("svg", {
    viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
    class: "sky-view",
    "aria-hidden": "true",
  });

  const defs = el("defs");
  const skyGrad = el("linearGradient", {
    id: skyGradId,
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1",
  });
  skyGrad.append(
    el("stop", { offset: "0%", "stop-color": "#060a14" }),
    el("stop", { offset: "80%", "stop-color": "#1b2a4a" }),
    el("stop", { offset: "96%", "stop-color": "#6b4a3a" }),
    el("stop", { offset: "100%", "stop-color": "#6b4a3a" })
  );

  const haloGrad = el("radialGradient", { id: haloGradId });
  haloGrad.append(
    el("stop", { offset: "0%", "stop-color": "#fff4d2", "stop-opacity": "0.8" }),
    el("stop", { offset: "42%", "stop-color": "#ffbf69", "stop-opacity": "0.32" }),
    el("stop", { offset: "100%", "stop-color": "#ffbf69", "stop-opacity": "0" })
  );
  defs.append(skyGrad, haloGrad);
  svg.append(defs);

  svg.append(
    el("rect", {
      x: "0",
      y: "0",
      width: WIDTH,
      height: HORIZON_Y + 1,
      fill: `url(#${skyGradId})`,
    })
  );

  const starGroup = el("g");
  for (const star of STARS) {
    starGroup.append(
      el("circle", {
        cx: star.cx,
        cy: star.cy,
        r: star.r,
        fill: "#e8eefc",
        opacity: star.opacity,
      })
    );
  }
  svg.append(starGroup);

  svg.append(
    el("rect", {
      x: "0",
      y: HORIZON_Y,
      width: WIDTH,
      height: HEIGHT - HORIZON_Y,
      fill: "#000000",
    }),
    el("path", {
      d: SILHOUETTE_PATH,
      fill: "#000000",
    })
  );

  const compassGroup = el("g");
  const firstStep = Math.ceil(azLeft / 45);
  const lastStep = Math.floor(azRight / 45);
  for (let step = firstStep; step <= lastStep; step += 1) {
    const x = azToX(step * 45);
    if (x < EDGE_MARGIN || x > WIDTH - EDGE_MARGIN) {
      continue;
    }
    const labelIndex = ((step % 8) + 8) % 8;
    const xFmt = fmt(x);
    compassGroup.append(
      el("line", {
        x1: xFmt,
        y1: HORIZON_Y,
        x2: xFmt,
        y2: HORIZON_Y + 5,
        stroke: "#cdc6b8",
        "stroke-opacity": "0.45",
        "stroke-width": "1",
      })
    );
    const label = el("text", {
      x: xFmt,
      y: HORIZON_Y + 20,
      "text-anchor": "middle",
      "font-size": "12",
    });
    label.textContent = labels[labelIndex] ?? "";
    compassGroup.append(label);
  }
  svg.append(compassGroup);

  svg.append(
    el("path", {
      id: trackId,
      d: pathD,
      fill: "none",
      stroke: "#ffbf69",
      "stroke-opacity": "0.38",
      "stroke-width": "1.5",
      "stroke-dasharray": "3 4",
      "stroke-linecap": "round",
    })
  );

  const endPoint = points[points.length - 1];
  const arrowAngle = endTangentAngle(points);
  svg.append(
    el("path", {
      d: "M-6 -3.5 L0 0 L-6 3.5",
      fill: "none",
      stroke: "#ffbf69",
      "stroke-opacity": "0.75",
      "stroke-width": "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      transform: `translate(${fmt(endPoint.x)} ${fmt(endPoint.y)}) rotate(${fmt(arrowAngle)})`,
    })
  );

  const approxLength = Math.max(estimateLength(points), 1);
  const outerTail = Math.min(26, Math.max(7, (24 / approxLength) * 100));
  svg.append(
    createTailLayer(pathD, outerTail, "#ffbf69", "0.45", "2.2"),
    createTailLayer(pathD, outerTail * 0.45, "#fff4d2", "0.9", "1.4")
  );

  const station = el("g");
  station.append(
    el("circle", { r: "8", fill: `url(#${haloGradId})` }),
    el("circle", { r: "2.2", fill: "#fff8e7" })
  );
  const motion = el("animateMotion", {
    dur: "4s",
    repeatCount: "indefinite",
    calcMode: "paced",
  });
  motion.append(el("mpath", { href: `#${trackId}` }));
  station.append(motion);
  svg.append(station);

  const peakPoint = points[peakIndex];
  const peakLabel = el("text", {
    x: fmt(Math.max(18, Math.min(WIDTH - 18, peakPoint.x))),
    y: fmt(Math.max(12, Math.min(HORIZON_Y - 6, peakPoint.y - 8))),
    "text-anchor": "middle",
    "font-size": "11",
  });
  peakLabel.textContent = `${Math.round(peakEl)}°`;
  svg.append(peakLabel);

  return svg;
}
