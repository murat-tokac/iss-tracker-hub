import { feature } from "topojson-client";
import atlas from "world-atlas/countries-110m.json" with { type: "json" };

// ISO 3166-1 numeric -> alpha-2 for every keyed feature in world-atlas/countries-110m.json.
const NUMERIC_TO_ALPHA2 = {
  "004": "AF", "008": "AL", "010": "AQ", "012": "DZ", "024": "AO",
  "031": "AZ", "032": "AR", "036": "AU", "040": "AT", "044": "BS",
  "050": "BD", "051": "AM", "056": "BE", "064": "BT", "068": "BO",
  "070": "BA", "072": "BW", "076": "BR", "084": "BZ", "090": "SB",
  "096": "BN", "100": "BG", "104": "MM", "108": "BI", "112": "BY",
  "116": "KH", "120": "CM", "124": "CA", "140": "CF", "144": "LK",
  "148": "TD", "152": "CL", "156": "CN", "158": "TW", "170": "CO",
  "178": "CG", "180": "CD", "188": "CR", "191": "HR", "192": "CU",
  "196": "CY", "203": "CZ", "204": "BJ", "208": "DK", "214": "DO",
  "218": "EC", "222": "SV", "226": "GQ", "231": "ET", "232": "ER",
  "233": "EE", "238": "FK", "242": "FJ", "246": "FI", "250": "FR",
  "260": "TF", "262": "DJ", "266": "GA", "268": "GE", "270": "GM",
  "275": "PS", "276": "DE", "288": "GH", "300": "GR", "304": "GL",
  "320": "GT", "324": "GN", "328": "GY", "332": "HT", "340": "HN",
  "348": "HU", "352": "IS", "356": "IN", "360": "ID", "364": "IR",
  "368": "IQ", "372": "IE", "376": "IL", "380": "IT", "384": "CI",
  "388": "JM", "392": "JP", "398": "KZ", "400": "JO", "404": "KE",
  "408": "KP", "410": "KR", "414": "KW", "417": "KG", "418": "LA",
  "422": "LB", "426": "LS", "428": "LV", "430": "LR", "434": "LY",
  "440": "LT", "442": "LU", "450": "MG", "454": "MW", "458": "MY",
  "466": "ML", "478": "MR", "484": "MX", "496": "MN", "498": "MD",
  "499": "ME", "504": "MA", "508": "MZ", "512": "OM", "516": "NA",
  "524": "NP", "528": "NL", "540": "NC", "548": "VU", "554": "NZ",
  "558": "NI", "562": "NE", "566": "NG", "578": "NO", "586": "PK",
  "591": "PA", "598": "PG", "600": "PY", "604": "PE", "608": "PH",
  "616": "PL", "620": "PT", "624": "GW", "626": "TL", "630": "PR",
  "634": "QA", "642": "RO", "643": "RU", "646": "RW", "682": "SA",
  "686": "SN", "688": "RS", "694": "SL", "703": "SK", "704": "VN",
  "705": "SI", "706": "SO", "710": "ZA", "716": "ZW", "724": "ES",
  "728": "SS", "729": "SD", "732": "EH", "740": "SR", "748": "SZ",
  "752": "SE", "756": "CH", "760": "SY", "762": "TJ", "764": "TH",
  "768": "TG", "780": "TT", "784": "AE", "788": "TN", "792": "TR",
  "795": "TM", "800": "UG", "804": "UA", "807": "MK", "818": "EG",
  "826": "GB", "834": "TZ", "840": "US", "854": "BF", "858": "UY",
  "860": "UZ", "862": "VE", "887": "YE", "894": "ZM",
};

// Short everyday overrides where Intl.DisplayNames returns verbose labels.
const SHORT_NAMES = {
  CD: { en: "DR Congo", tr: "DR Kongo" },
  CG: { en: "Republic of the Congo", tr: "Kongo" },
  MM: { en: "Myanmar", tr: "Myanmar" },
  PS: { en: "Palestine", tr: "Filistin" },
  US: { en: "United States", tr: "ABD" },
  CI: { en: "Ivory Coast", tr: "Fildişi Sahili" },
  TL: { en: "East Timor", tr: "Doğu Timor" },
};

// The map data draws French Guiana as part of France.
const FRENCH_GUIANA = { en: "French Guiana", tr: "Fransız Guyanası" };

// Features in countries-110m.json that carry no ISO numeric id.
const UNKEYED_NAMES = {
  "Kosovo": { en: "Kosovo", tr: "Kosova" },
  "N. Cyprus": { en: "Northern Cyprus", tr: "Kuzey Kıbrıs" },
  "Somaliland": { en: "Somaliland", tr: "Somaliland" },
};

const EN_DISPLAY = new Intl.DisplayNames(["en"], { type: "region" });
const TR_DISPLAY = new Intl.DisplayNames(["tr"], { type: "region" });

const SOUTHERN_OCEAN = Object.freeze({ en: "Southern Ocean", tr: "Güney Okyanusu" });
const ARCTIC_OCEAN = Object.freeze({ en: "Arctic Ocean", tr: "Arktik Okyanusu" });
const INDIAN_OCEAN = Object.freeze({ en: "Indian Ocean", tr: "Hint Okyanusu" });
const NORTH_ATLANTIC = Object.freeze({ en: "North Atlantic Ocean", tr: "Kuzey Atlas Okyanusu" });
const SOUTH_ATLANTIC = Object.freeze({ en: "South Atlantic Ocean", tr: "Güney Atlas Okyanusu" });
const NORTH_PACIFIC = Object.freeze({ en: "North Pacific Ocean", tr: "Kuzey Pasifik Okyanusu" });
const SOUTH_PACIFIC = Object.freeze({ en: "South Pacific Ocean", tr: "Güney Pasifik Okyanusu" });
const EARTH_FALLBACK = Object.freeze({ en: "Earth", tr: "Dünya" });

function normalizeLon(lon) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function clampLat(lat) {
  return Math.max(-90, Math.min(90, lat));
}

function buildRing(coords) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < coords.length; i++) {
    const [lon, lat] = coords[i];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return { coords, minLon, maxLon, minLat, maxLat };
}

function prepareRing(ring) {
  const coords = [[ring[0][0], ring[0][1]]];
  let offset = 0;

  for (let i = 1; i < ring.length; i++) {
    const diff = ring[i][0] - ring[i - 1][0];
    if (diff > 180) {
      offset -= 360;
    } else if (diff < -180) {
      offset += 360;
    }
    coords.push([ring[i][0] + offset, ring[i][1]]);
  }

  // A nonzero net offset means the ring wraps around a pole (Antarctica).
  // Close it past ±90 so horizontal ray casting covers the pole cleanly.
  if (offset !== 0) {
    const start = ring[0];
    const end = ring[ring.length - 2];
    const poleLat = start[1] < 0 ? -91 : 91;
    const polar = ring.slice(0, -1);
    polar.push([end[0], poleLat], [start[0], poleLat], [start[0], start[1]]);
    return buildRing(polar);
  }

  return buildRing(coords);
}

function rayCast(x, y, coords) {
  let inside = false;
  for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
    const [xi, yi] = coords[i];
    const [xj, yj] = coords[j];
    if ((yi > y) !== (yj > y)) {
      const intersectX = xi + ((y - yi) * (xj - xi)) / (yj - yi);
      if (x < intersectX) {
        inside = !inside;
      }
    }
  }
  return inside;
}

function inBbox(lon, lat, box) {
  if (lat < box.minLat || lat > box.maxLat) return false;
  if (lon >= box.minLon && lon <= box.maxLon) return true;
  if (box.minLon < -180 && lon - 360 >= box.minLon && lon - 360 <= box.maxLon) return true;
  if (box.maxLon > 180 && lon + 360 >= box.minLon && lon + 360 <= box.maxLon) return true;
  return false;
}

function pointInRing(lon, lat, ring) {
  if (lat < ring.minLat || lat > ring.maxLat) return false;
  if (lon >= ring.minLon && lon <= ring.maxLon && rayCast(lon, lat, ring.coords)) {
    return true;
  }
  if (ring.minLon < -180) {
    const shifted = lon - 360;
    if (shifted >= ring.minLon && shifted <= ring.maxLon && rayCast(shifted, lat, ring.coords)) {
      return true;
    }
  }
  if (ring.maxLon > 180) {
    const shifted = lon + 360;
    if (shifted >= ring.minLon && shifted <= ring.maxLon && rayCast(shifted, lat, ring.coords)) {
      return true;
    }
  }
  return false;
}

function pointInPolygon(lon, lat, polygon) {
  if (!pointInRing(lon, lat, polygon.outer)) return false;
  for (let i = 0; i < polygon.holes.length; i++) {
    if (pointInRing(lon, lat, polygon.holes[i])) return false;
  }
  return true;
}

function resolveCountryName(geoFeature) {
  const id = geoFeature.id != null ? String(geoFeature.id).padStart(3, "0") : null;
  const alpha2 = id ? NUMERIC_TO_ALPHA2[id] : null;

  if (alpha2) {
    if (SHORT_NAMES[alpha2]) {
      return Object.freeze({ ...SHORT_NAMES[alpha2] });
    }
    const en = EN_DISPLAY.of(alpha2) || geoFeature.properties?.name || alpha2;
    const tr = TR_DISPLAY.of(alpha2) || en;
    return Object.freeze({ en, tr });
  }

  const rawName = geoFeature.properties?.name || "";
  if (UNKEYED_NAMES[rawName]) {
    return Object.freeze({ ...UNKEYED_NAMES[rawName] });
  }
  const fallback = rawName || EARTH_FALLBACK.en;
  return Object.freeze({ en: fallback, tr: fallback });
}

function prepareCountries() {
  const collection = feature(atlas, atlas.objects.countries);
  const countries = [];

  for (const geoFeature of collection.features) {
    const { geometry } = geoFeature;
    if (!geometry) continue;

    const rawPolygons =
      geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

    const polygons = [];
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    for (const rings of rawPolygons) {
      const outer = prepareRing(rings[0]);
      const holes = [];
      for (let i = 1; i < rings.length; i++) {
        holes.push(prepareRing(rings[i]));
      }
      polygons.push({ outer, holes });

      if (outer.minLon < minLon) minLon = outer.minLon;
      if (outer.maxLon > maxLon) maxLon = outer.maxLon;
      if (outer.minLat < minLat) minLat = outer.minLat;
      if (outer.maxLat > maxLat) maxLat = outer.maxLat;
    }

    countries.push({
      name: resolveCountryName(geoFeature),
      bbox: { minLon, maxLon, minLat, maxLat },
      polygons,
    });
  }

  return countries;
}

function seaBox(minLat, maxLat, minLon, maxLon, en, tr) {
  return {
    type: "box",
    minLat,
    maxLat,
    minLon,
    maxLon,
    name: Object.freeze({ en, tr }),
  };
}

function seaPoly(coords, en, tr) {
  return {
    type: "poly",
    ring: buildRing(coords),
    name: Object.freeze({ en, tr }),
  };
}

// Ordered from enclosed basins to open marginal seas; land is matched first.
const SEAS = [
  seaBox(36.5, 47.2, 46.5, 54.8, "Caspian Sea", "Hazar Denizi"),
  seaBox(40.3, 41.1, 26.9, 29.5, "Sea of Marmara", "Marmara Denizi"),
  seaBox(35.6, 41.0, 23.0, 26.9, "Aegean Sea", "Ege Denizi"),
  seaBox(40.9, 47.3, 27.4, 42.0, "Black Sea", "Karadeniz"),
  seaPoly(
    [[32.0, 30.0], [37.0, 30.0], [44.0, 12.6], [40.0, 12.6]],
    "Red Sea",
    "Kızıldeniz"
  ),
  seaBox(23.8, 30.6, 47.5, 56.5, "Persian Gulf", "Basra Körfezi"),
  seaPoly(
    [
      [-5.6, 36.5], [0.0, 41.5], [3.0, 44.0], [14.0, 46.0], [20.0, 44.0],
      [27.4, 41.0], [30.0, 40.9], [36.5, 37.5], [36.5, 30.0], [-5.6, 30.0],
    ],
    "Mediterranean Sea",
    "Akdeniz"
  ),
  seaPoly(
    [[10.0, 53.5], [10.0, 56.0], [12.5, 58.0], [18.0, 66.5], [30.5, 66.5], [30.5, 53.5]],
    "Baltic Sea",
    "Baltık Denizi"
  ),
  seaBox(51.0, 61.5, -2.5, 11.5, "North Sea", "Kuzey Denizi"),
  seaPoly(
    [
      [-98.0, 18.0], [-98.0, 30.5], [-81.5, 30.5], [-80.8, 24.5],
      [-85.0, 21.5], [-90.5, 21.0], [-91.0, 18.0],
    ],
    "Gulf of Mexico",
    "Meksika Körfezi"
  ),
  seaPoly(
    [
      [-89.0, 21.5], [-84.5, 22.5], [-74.0, 20.0], [-65.0, 18.5], [-60.5, 16.0],
      [-60.5, 10.0], [-77.5, 8.5], [-83.5, 9.5], [-85.0, 12.0], [-89.0, 16.0],
    ],
    "Caribbean Sea",
    "Karayip Denizi"
  ),
  seaBox(51.0, 66.5, -95.0, -76.0, "Hudson Bay", "Hudson Körfezi"),
  seaPoly(
    [[42.5, 11.0], [42.5, 15.0], [50.0, 25.5], [72.0, 25.5], [77.5, 8.0], [51.5, 10.0]],
    "Arabian Sea",
    "Umman Denizi"
  ),
  seaBox(6.0, 23.0, 79.5, 98.5, "Bay of Bengal", "Bengal Körfezi"),
  seaPoly(
    [
      [99.0, 6.0], [99.0, 14.5], [105.0, 22.5], [120.5, 24.5], [121.5, 18.5],
      [120.5, 12.0], [117.5, 7.0], [110.0, 1.0], [103.5, 1.0],
    ],
    "South China Sea",
    "Güney Çin Denizi"
  ),
  seaBox(24.5, 33.5, 119.5, 129.0, "East China Sea", "Doğu Çin Denizi"),
  seaPoly(
    [
      [127.0, 35.0], [127.0, 43.0], [139.0, 51.5], [142.0, 51.5],
      [141.5, 42.0], [139.5, 38.0], [135.5, 35.5], [130.0, 34.0],
    ],
    "Sea of Japan",
    "Japon Denizi"
  ),
  seaPoly(
    [[135.0, 44.0], [135.0, 62.0], [163.0, 62.0], [156.5, 51.0], [145.5, 43.5]],
    "Sea of Okhotsk",
    "Ohotsk Denizi"
  ),
  // Unwrapped across the antimeridian (162°E to 158°W = 202°).
  seaPoly(
    [[162.0, 54.0], [162.0, 66.5], [202.0, 66.5], [202.0, 54.5], [180.0, 51.5], [170.0, 52.5]],
    "Bering Sea",
    "Bering Denizi"
  ),
  seaPoly(
    [[147.0, -46.5], [147.0, -28.0], [173.0, -28.0], [173.5, -39.0], [166.5, -46.5]],
    "Tasman Sea",
    "Tasman Denizi"
  ),
  seaBox(-28.0, -9.0, 142.0, 168.0, "Coral Sea", "Mercan Denizi"),
];

// Ocean dividers follow Cape Agulhas (20°E), Tasmania (147°E), and Cape Horn (-67.3°W).
const INDIAN_OCEAN_RING = buildRing([
  [20.0, -60.5], [20.0, -34.0], [35.0, 30.0], [100.0, 30.0], [100.0, 5.0],
  [105.5, -6.0], [127.0, -9.0], [142.0, -11.0], [147.0, -43.0], [147.0, -60.5],
]);

const ATLANTIC_OCEAN_RING = buildRing([
  [-100.0, 67.0], [-100.0, 20.0], [-92.0, 15.0], [-84.0, 10.0], [-79.5, 9.0],
  [-76.0, 5.0], [-70.0, -18.0], [-70.0, -54.0], [-67.3, -56.0], [-67.3, -60.5],
  [20.0, -60.5], [20.0, 67.0],
]);

const COUNTRIES = prepareCountries();

function matchesSea(lon, lat, sea) {
  if (sea.type === "box") {
    return (
      lat >= sea.minLat &&
      lat <= sea.maxLat &&
      lon >= sea.minLon &&
      lon <= sea.maxLon
    );
  }
  return pointInRing(lon, lat, sea.ring);
}

function describeWater(lon, lat) {
  for (let i = 0; i < SEAS.length; i++) {
    if (matchesSea(lon, lat, SEAS[i])) {
      return SEAS[i].name;
    }
  }

  if (lat < -60) return SOUTHERN_OCEAN;
  if (lat > 66.5 || (lat >= 63.5 && lon >= 31 && lon <= 46)) return ARCTIC_OCEAN;
  if (pointInRing(lon, lat, INDIAN_OCEAN_RING)) return INDIAN_OCEAN;
  if (pointInRing(lon, lat, ATLANTIC_OCEAN_RING)) {
    return lat >= 0 ? NORTH_ATLANTIC : SOUTH_ATLANTIC;
  }
  return lat >= 0 ? NORTH_PACIFIC : SOUTH_PACIFIC;
}

export function describePlace(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return EARTH_FALLBACK;
  }

  const clampedLat = clampLat(lat);
  const normLon = normalizeLon(lon);

  for (let i = 0; i < COUNTRIES.length; i++) {
    const country = COUNTRIES[i];
    if (!inBbox(normLon, clampedLat, country.bbox)) continue;

    for (let j = 0; j < country.polygons.length; j++) {
      if (pointInPolygon(normLon, clampedLat, country.polygons[j])) {
        return country.name.en === "France" && lat < 10 ? FRENCH_GUIANA : country.name;
      }
    }
  }

  return describeWater(normLon, clampedLat);
}

const TAKES_THE = /\b(Sea|Ocean|Gulf|Bay|Channel|Strait|States|Kingdom|Emirates|Republic|Congo|Netherlands|Philippines|Bahamas|Islands|Territories)\b/;

// "Over the Red Sea", but "Over Sudan".
export function withArticle(name) {
  return TAKES_THE.test(name) && !/^The /i.test(name) ? `the ${name}` : name;
}
