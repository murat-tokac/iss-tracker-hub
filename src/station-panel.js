import { getLanguage, t } from "./i18n.js";

// NASA's official round-the-clock streams. If NASA restarts one, its id changes here.
const STREAMS = [
  { id: "1NnJYU17ulc", label: "streamEarth" },
  { id: "-7rurBIgjgw", label: "streamStation" },
];

// From https://www.nasa.gov/international-space-station/space-station-facts-and-figures/
const FACTS = [
  { figure: { tr: "16", en: "16" }, tr: "Bir günde 16 gün doğumu ve 16 gün batımı görür.", en: "sunrises and 16 sunsets every single day." },
  { figure: { tr: "2000", en: "2000" }, tr: "Kasım 2000'den beri hiç boş kalmadı, içinde hep insan var.", en: "is when people moved in. It has never been empty since that November." },
  { figure: { tr: "7 kişi", en: "7 people" }, tr: "Genellikle yedi kişi yaşar ve çalışır.", en: "usually live and work on board." },
  { figure: { tr: "109 m", en: "109 m" }, tr: "Bir ucundan öbürüne uzunluğu, bir futbol sahası kadar.", en: "from end to end, about the length of a football field." },
  { figure: { tr: "2 saat", en: "2 hours" }, tr: "Kasları ve kemikleri zayıflamasın diye her gün en az iki saat spor yaparlar.", en: "of exercise a day, at least, to keep muscles and bones strong." },
  { figure: { tr: "1 gün", en: "1 day" }, tr: "Bir günde aldığı yol, Ay'a gidip dönmek kadar.", en: "of flying covers about the distance to the Moon and back." },
  { figure: { tr: "%90", en: "90%" }, tr: "Dünya nüfusunun yüzde 90'ından fazlası onun yolunun altında yaşar.", en: "of the world's people, and more, live below its path." },
  { figure: { tr: "42 uçuş", en: "42 flights" }, tr: "Büyük parçaları 42 uçuşla taşındı ve uzayda birleştirildi.", en: "carried its large parts up, to be put together in space." },
];

// The dialog with the live camera and facts. The video loads only when asked for, so
// nothing is requested from YouTube before that.
export function createStationPanel({ dialog, screen, tabs, facts, watchLink }) {
  let selected = 0;
  let playing = false;

  function renderScreen() {
    const { id, label } = STREAMS[selected];
    watchLink.href = `https://www.youtube.com/watch?v=${id}`;
    if (playing) {
      const frame = document.createElement("iframe");
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0`;
      frame.title = t(label);
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      screen.replaceChildren(frame);
      return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary";
    button.textContent = t("playStream");
    button.addEventListener("click", () => {
      playing = true;
      renderScreen();
    });
    screen.replaceChildren(button);
  }

  function renderTabs() {
    tabs.replaceChildren(
      ...STREAMS.map(({ label }, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = t(label);
        button.setAttribute("aria-pressed", String(index === selected));
        button.addEventListener("click", () => {
          selected = index;
          renderScreen();
          renderTabs();
          tabs.children[index].focus();
        });
        return button;
      }),
    );
  }

  function renderFacts() {
    const language = getLanguage();
    facts.replaceChildren(
      ...FACTS.map((fact) => {
        const item = document.createElement("li");
        const figure = document.createElement("strong");
        figure.textContent = fact.figure[language];
        item.append(figure, ` ${fact[language]}`);
        return item;
      }),
    );
  }

  function render() {
    renderScreen();
    renderTabs();
    renderFacts();
  }

  dialog.addEventListener("close", () => {
    playing = false; // also stops the video
    renderScreen();
  });

  return {
    open() {
      render();
      dialog.showModal();
    },
    render,
  };
}
