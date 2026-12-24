const STORAGE_KEY = "lang";
const LANGUAGES = ["tr", "en"];

const STRINGS = {
  tr: {
    title: "ISS Tracker: Uzay istasyonu şu an nerede?",
    description:
      "Uluslararası Uzay İstasyonu şu an nerede? İstasyonu gecesi ve gündüzü gerçek olan 3B Dünya üzerinde canlı izle, şehrinden ne zaman geçeceğini öğren.",
    languageGroup: "Dil",
    loading: "Konum yükleniyor…",
    overPlace: "{place} üzerinde",
    motion: "Saatte {speed} km hızla, {alt} km yukarıda",
    travelled: "Sen buradayken {km} km yol aldı",
    replay: "Son turunu izle",
    replayStop: "Şimdiye dön",
    replayMotion: "Saat {time}, 92 dakikalık son turu 45 saniyede",
    replayTravelled: "Bu turda {km} km yol aldı",
    startsIn: "{duration} sonra",
    happeningNow: "Şu an geçiyor, dışarı bak!",
    hours: "{n} saat",
    minutesLeft: "{n} dakika",
    days: "{n} gün",
    openPasses: "Şehrimden ne zaman geçecek?",
    close: "Kapat",
    cityLabel: "Şehir",
    cityExample: "Örneğin İzmir",
    search: "Ara",
    useLocation: "Konumumu kullan",
    searching: "Aranıyor…",
    locating: "Konum alınıyor…",
    chooseCity: "Birden fazla sonuç var, birini seç:",
    cityNotFound: "Bu isimde bir şehir bulunamadı. Yazımı kontrol edip tekrar dene.",
    searchError: "Şehir araması şu an yapılamıyor. Bağlantını kontrol edip tekrar dene.",
    locationDenied: "Konum izni verilmedi. İstersen bir şehir arayabilirsin.",
    locationUnavailable: "Konumun alınamadı. Bir şehir arayabilirsin.",
    yourLocation: "Konumun",
    noPass: "Önümüzdeki 5 gün içinde gözle görülebilecek bir geçiş yok.",
    noPassHint:
      "İstasyonu görebilmek için gökyüzü karanlık olmalı, istasyon ise hâlâ güneş almalı.",
    lookNote:
      "Çok parlak bir yıldız gibi, sessizce kayarak geçer. Teleskop gerekmez, gökyüzünün açık olması yeterli. Saatler şehrin yerel saatidir.",
    staleNote: "Yörünge verisi güncel değil, konum tam doğru olmayabilir.",
    noWebgl: "3B Dünya bu cihazda açılamadı. Konum bilgisi yine de canlı güncelleniyor.",
    tleError:
      "Yörünge verisi yüklenemedi, bu yüzden istasyonun konumu gösterilemiyor. Bağlantını kontrol edip tekrar dene.",
    retry: "Tekrar dene",
    nextPlace: "Sırada: {place}, {time} sonra",
    seconds: "{n} saniye",
    cityCountdown: "{city} geçişi: {countdown}",
    cityNow: "{city}: şu an geçiyor, dışarı bak!",
    addToCalendar: "Takvime ekle",
    calendarTitle: "Uzay istasyonu geçiyor ({city})",
    sound: "Ses",
    lightTheme: "Açık tema",
    viewGroup: "Bakış",
    viewChase: "Takip",
    viewWindow: "Pencere",
    viewGlobe: "Uzak",
    explore: "Keşfet",
    exploreHint: "Şu an gündüz olan bir yere uç",
    stationOver: "İstasyon şu an {place} üzerinde",
    followAgain: "İstasyona dön",
    openStation: "Canlı kamera",
    stationTitle: "İstasyondan canlı",
    streamGroup: "Kamera",
    streamEarth: "Dünya manzarası",
    streamStation: "İstasyon",
    playStream: "Canlı yayını aç",
    streamNote: "NASA'nın yayını, YouTube üzerinden. İstasyon gece tarafındayken ya da bağlantı kesilince görüntü kararabilir.",
    watchOnYoutube: "YouTube'da aç",
    factsTitle: "Biliyor muydun?",
    factsSource: "Kaynak: NASA",
    sourceCode: "Kaynak kodu",
    credit: "Bulutlar gerçek ve günceldir. Değiştirilmiş EUMETSAT verisi içerir. Uydu görüntüleri: NASA. Hava tahmini: Open-Meteo.",
    today: "Bugün",
    tomorrow: "Yarın",
    yesterday: "Dün",
    nextPass:
      "{duration} boyunca {from} {to} doğru geçecek. En yüksek noktası ufuktan {elevation}° yukarıda.",
    passRoute: "{from} → {to} · {duration}",
    qualityWeak: "Zayıf geçiş",
    qualityGood: "İyi geçiş",
    qualityGreat: "Çok iyi geçiş",
    skyClear: "Gökyüzü açık",
    skyPartly: "Parçalı bulutlu",
    skyOvercast: "Gökyüzü kapalı",
    forecast: "Tahmin: {sky}",
    minuteOne: "{n} dakika",
    minuteOther: "{n} dakika",
    minutesShort: "{n} dk",
  },
  en: {
    title: "ISS Tracker: where is the space station right now?",
    description:
      "Where is the International Space Station right now? Follow it live on a 3D Earth with real day and night, and find out when it passes over your city.",
    languageGroup: "Language",
    loading: "Loading position…",
    overPlace: "Over {place}",
    motion: "Moving at {speed} km/h, {alt} km up",
    travelled: "It has flown {km} km since you arrived",
    replay: "Watch its last orbit",
    replayStop: "Back to now",
    replayMotion: "At {time}, its last 92-minute orbit in 45 seconds",
    replayTravelled: "{km} km flown in this orbit",
    startsIn: "in {duration}",
    happeningNow: "It is passing right now, look outside!",
    hours: "{n} hr",
    minutesLeft: "{n} min",
    days: "{n} d",
    openPasses: "When will it pass over my city?",
    close: "Close",
    cityLabel: "City",
    cityExample: "For example London",
    search: "Search",
    useLocation: "Use my location",
    searching: "Searching…",
    locating: "Getting your location…",
    chooseCity: "Several matches, pick one:",
    cityNotFound: "No city found with that name. Check the spelling and try again.",
    searchError: "City search isn't working right now. Check your connection and try again.",
    locationDenied: "Location permission was denied. You can search for a city instead.",
    locationUnavailable: "Couldn't get your location. You can search for a city instead.",
    yourLocation: "Your location",
    noPass: "No visible pass in the next 5 days.",
    noPassHint:
      "To be seen, the sky must be dark where you are while the station is still in sunlight.",
    lookNote:
      "It looks like a very bright star gliding silently. No telescope needed, just a clear sky. Times are local to the city.",
    staleNote: "Orbit data is out of date, so the position may not be exact.",
    noWebgl: "The 3D Earth couldn't start on this device. The text still updates live.",
    tleError:
      "Orbit data couldn't be loaded, so the station's position can't be shown. Check your connection and try again.",
    retry: "Try again",
    nextPlace: "Next: {place}, in {time}",
    seconds: "{n} sec",
    cityCountdown: "Over {city} {countdown}",
    cityNow: "Over {city} right now, look outside!",
    addToCalendar: "Add to calendar",
    calendarTitle: "Space station passes over {city}",
    sound: "Sound",
    lightTheme: "Light theme",
    viewGroup: "View",
    viewChase: "Follow",
    viewWindow: "Window",
    viewGlobe: "Globe",
    explore: "Explore",
    exploreHint: "Fly to a place that is in daylight now",
    stationOver: "The station is over {place}",
    followAgain: "Back to the station",
    openStation: "Live camera",
    stationTitle: "Live from the station",
    streamGroup: "Camera",
    streamEarth: "Earth views",
    streamStation: "Station",
    playStream: "Play the live stream",
    streamNote: "NASA's stream, through YouTube. It goes dark on the night side or when the link drops.",
    watchOnYoutube: "Open on YouTube",
    factsTitle: "Did you know?",
    factsSource: "Source: NASA",
    sourceCode: "Source code",
    credit: "The clouds are real and recent. Contains modified EUMETSAT data. Satellite images: NASA. Weather forecast: Open-Meteo.",
    today: "Today",
    tomorrow: "Tomorrow",
    yesterday: "Yesterday",
    nextPass:
      "It crosses from {from} to {to} in {duration}. At its highest it is {elevation}° above the horizon.",
    passRoute: "{from} → {to} · {duration}",
    qualityWeak: "Weak pass",
    qualityGood: "Good pass",
    qualityGreat: "Very good pass",
    skyClear: "Clear sky",
    skyPartly: "Partly cloudy",
    skyOvercast: "Overcast",
    forecast: "Forecast: {sky}",
    minuteOne: "{n} minute",
    minuteOther: "{n} minutes",
    minutesShort: "{n} min",
  },
};

// Eight compass points, clockwise from north. "from" and "to" hold the forms used
// inside a sentence; Turkish needs fixed suffixes, so they are spelled out.
const EN_DIRECTIONS = [
  "the north", "the northeast", "the east", "the southeast",
  "the south", "the southwest", "the west", "the northwest",
];

const COMPASS = {
  tr: {
    name: ["Kuzey", "Kuzeydoğu", "Doğu", "Güneydoğu", "Güney", "Güneybatı", "Batı", "Kuzeybatı"],
    from: ["kuzeyden", "kuzeydoğudan", "doğudan", "güneydoğudan", "güneyden", "güneybatıdan", "batıdan", "kuzeybatıdan"],
    to: ["kuzeye", "kuzeydoğuya", "doğuya", "güneydoğuya", "güneye", "güneybatıya", "batıya", "kuzeybatıya"],
  },
  en: {
    name: ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"],
    from: EN_DIRECTIONS,
    to: EN_DIRECTIONS,
  },
};

let language = "en";
let numberFormat = new Intl.NumberFormat(language);

function readStoredLanguage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.includes(stored) ? stored : null;
  } catch {
    // Storage can be blocked (private mode, strict settings); the choice just won't persist.
    return null;
  }
}

function writeStoredLanguage(value) {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // See readStoredLanguage.
  }
}

function syncDocument() {
  numberFormat = new Intl.NumberFormat(language);
  document.documentElement.lang = language;
  document.title = t("title");
  document.querySelector('meta[name="description"]').setAttribute("content", t("description"));
}

export function initLanguage() {
  const fromBrowser = navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
  language = readStoredLanguage() ?? fromBrowser;
  syncDocument();
}

export function getLanguage() {
  return language;
}

export function setLanguage(next) {
  if (!LANGUAGES.includes(next)) return;
  language = next;
  writeStoredLanguage(next);
  syncDocument();
}

export function t(key, vars = {}) {
  return STRINGS[language][key].replace(/\{(\w+)\}/g, (_, name) => vars[name]);
}

export function formatNumber(value) {
  return numberFormat.format(value);
}

// form is "name", "from" or "to".
export function compass(azimuthDeg, form) {
  const index = Math.round((((azimuthDeg % 360) + 360) % 360) / 45) % 8;
  return COMPASS[language][form][index];
}

export function compassNames() {
  return COMPASS[language].name;
}

// Fills elements marked with data-i18n (text) and data-i18n-attr ("attr:key;attr:key").
export function applyTranslations(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attribute, key] = pair.split(":");
      el.setAttribute(attribute, t(key));
    }
  }
}
