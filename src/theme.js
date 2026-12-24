const STORAGE_KEY = "theme";
const BAR_COLORS = { dark: "#05070d", light: "#c9dcec" };

export function loadTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark"; // storage can be blocked
  }
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = BAR_COLORS[theme];
  document.querySelector('meta[name="color-scheme"]').content = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The choice just won't be remembered.
  }
}
