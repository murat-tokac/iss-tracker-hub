import { sunElevation } from "./orbit.js";

const MIN_SUN_DEGREES = 14; // lower than this the ground is too dark to enjoy

// Places worth a look from above. `height` is the camera's height in Earth radii.
export const SIGHTS = [
  { lat: 30.7, lon: 31.1, height: 0.17, tr: ["Nil Deltası", "Çölün ortasında yeşil bir yelpaze. Nil burada Akdeniz'e kavuşur."], en: ["The Nile Delta", "A green fan in the desert, where the Nile meets the Mediterranean."] },
  { lat: 28.2, lon: 86.7, height: 0.2, tr: ["Himalayalar", "Everest burada: 8.849 metreyle dünyanın en yüksek dağı."], en: ["The Himalayas", "Home of Everest, the highest mountain on Earth at 8,849 metres."] },
  { lat: 40.8, lon: 28.9, height: 0.13, tr: ["İstanbul Boğazı", "İki kıtayı ayırır, Karadeniz'i Marmara'ya bağlar."], en: ["The Bosphorus", "It parts two continents and joins the Black Sea to the Sea of Marmara."] },
  { lat: 38.8, lon: 33.4, height: 0.13, tr: ["Tuz Gölü", "Yazın büyük bölümü kurur, geriye bembeyaz tuz kalır."], en: ["Lake Tuz", "Most of this Turkish lake dries up in summer and leaves white salt behind."] },
  { lat: 31.4, lon: 35.5, height: 0.13, tr: ["Lut Gölü", "Karadaki en alçak yer: kıyısı deniz seviyesinin 430 metre altında."], en: ["The Dead Sea", "The lowest place on land: its shore lies 430 metres below sea level."] },
  { lat: 21.1, lon: -11.4, height: 0.12, tr: ["Sahra'nın Gözü", "Çölde yaklaşık 40 kilometre genişliğinde bir halka. Astronotlar onu yer işareti olarak kullandı."], en: ["The Eye of the Sahara", "A ring about 40 kilometres wide that astronauts have used as a landmark."] },
  { lat: -3.1, lon: 37.3, height: 0.13, tr: ["Kilimanjaro", "Afrika'nın en yüksek dağı, 5.895 metre. Ekvatora çok yakın ama zirvesinde buz var."], en: ["Kilimanjaro", "Africa's highest mountain, 5,895 metres. Close to the equator, yet with ice on top."] },
  { lat: 45.0, lon: 60.0, height: 0.18, tr: ["Aral Gölü", "Dünyanın dördüncü büyük gölüydü. Nehirleri tarlalara çevrilince çoğu kurudu."], en: ["The Aral Sea", "Once the fourth largest lake. Its rivers were sent to farmland and most of it dried up."] },
  { lat: 53.6, lon: 108.0, height: 0.22, tr: ["Baykal Gölü", "Dünyanın en derin gölü: 1.642 metre."], en: ["Lake Baikal", "The deepest lake on Earth: 1,642 metres."] },
  { lat: 35.3, lon: 138.7, height: 0.13, tr: ["Fuji Dağı", "Japonya'nın en yüksek dağı, 3.776 metre. Kendisi bir yanardağ."], en: ["Mount Fuji", "Japan's highest mountain at 3,776 metres, and a volcano."] },
  { lat: -18.4, lon: 147.2, height: 0.18, tr: ["Büyük Set Resifi", "Dünyanın en büyük mercan resifi. Kıyı boyunca 2.300 kilometre uzanır."], en: ["The Great Barrier Reef", "The largest coral reef on Earth, 2,300 kilometres along the coast."] },
  { lat: -43.6, lon: 170.3, height: 0.17, tr: ["Güney Alpleri", "Yeni Zelanda'nın omurgası. En yüksek yeri Cook Dağı, 3.724 metre."], en: ["The Southern Alps", "The backbone of New Zealand. Its highest point is Aoraki / Mount Cook, 3,724 metres."] },
  { lat: 19.8, lon: -155.6, height: 0.13, tr: ["Hawaii", "Mauna Kea, deniz tabanından ölçülünce 10 kilometreyi geçer. Everest'ten bile uzun."], en: ["Hawaii", "Measured from the sea floor, Mauna Kea is over 10 kilometres tall, more than Everest."] },
  { lat: 36.2, lon: -112.6, height: 0.13, tr: ["Büyük Kanyon", "Colorado Nehri'nin oyduğu 446 kilometre uzunluğunda bir vadi."], en: ["The Grand Canyon", "A valley 446 kilometres long, carved by the Colorado River."] },
  { lat: 24.2, lon: -77.2, height: 0.16, tr: ["Bahamalar", "Açık mavi yerler sığ kumluk, koyu mavi yerler derin okyanus."], en: ["The Bahamas", "The pale blue is shallow sand, the dark blue is deep ocean."] },
  { lat: -0.6, lon: -50.5, height: 0.2, tr: ["Amazon'un ağzı", "Dünyanın en çok su taşıyan nehri burada okyanusa dökülür."], en: ["The mouth of the Amazon", "The river that carries the most water on Earth meets the ocean here."] },
  { lat: -49.6, lon: -73.0, height: 0.18, tr: ["Patagonya buzulları", "Güney yarımkürenin Antarktika dışındaki en büyük buz alanı."], en: ["The ice of Patagonia", "The largest ice field in the southern hemisphere outside Antarctica."] },
];

// A sight in daylight, different from the ones just seen.
export function pickSight(date, seen = [], random = Math.random) {
  const lit = SIGHTS.filter((sight) => sunElevation(sight, date) > MIN_SUN_DEGREES);
  const fresh = lit.filter((sight) => !seen.includes(sight));
  const choices = fresh.length > 0 ? fresh : lit.filter((sight) => sight !== seen.at(-1));
  return choices[Math.floor(random() * choices.length)] ?? lit[0] ?? null;
}
