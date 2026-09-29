// src/services/userPreferences.js
// Local storage service for storing user preferences (Firebase removed)

// Default preferences
const DEFAULT_PREFERENCES = {
    theme: 'dark',
    colorPalette: 'CYAN',
    language: 'tr',
    units: 'metric', // 'metric' or 'imperial'
    location: {
        lat: null,
        lon: null,
        name: null
    },
    notifications: {
        passAlerts: false,
        emailAlerts: false
    },
    savedImages: []
};

let cachedPreferences = null;
const listeners = [];

// Get current preferences
function getPreferences() {
    if (!cachedPreferences) {
        cachedPreferences = loadLocalPreferences();
    }
    return cachedPreferences;
}

// Save all preferences
async function savePreferences(prefs) {
    try {
        localStorage.setItem('isshub:preferences', JSON.stringify(prefs));
        cachedPreferences = prefs;
        notifyListeners(prefs);
        return { success: true, local: true };
    } catch (e) {
        console.error('[UserPrefs] Save failed:', e);
        return { success: false, error: e.message };
    }
}

// Update a single preference
async function updatePreference(key, value) {
    const currentPrefs = getPreferences();
    const newPrefs = { ...currentPrefs, [key]: value };
    return savePreferences(newPrefs);
}

// Update nested preference (e.g., location.lat)
async function updateNestedPreference(path, value) {
    const prefs = getPreferences();
    const keys = path.split('.');
    let obj = prefs;
    for (let i = 0; i < keys.length - 1; i++) {
        if (!obj[keys[i]]) obj[keys[i]] = {};
        obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    return savePreferences(prefs);
}

// Set user location
async function setUserLocation(lat, lon, name) {
    return updatePreference('location', { lat, lon, name });
}

// Set theme preference
async function setTheme(theme) {
    return updatePreference('theme', theme);
}

// Set color palette
async function setColorPalette(palette) {
    return updatePreference('colorPalette', palette);
}

// Set language
async function setLanguage(lang) {
    return updatePreference('language', lang);
}

// Enable/disable pass notifications
async function setPassNotifications(enabled) {
    return updateNestedPreference('notifications.passAlerts', enabled);
}

// Subscribe to preference changes
function onPreferencesChange(callback) {
    listeners.push(callback);
    // Immediately call with current state
    callback(getPreferences());

    return () => {
        const index = listeners.indexOf(callback);
        if (index > -1) listeners.splice(index, 1);
    };
}

function notifyListeners(prefs) {
    listeners.forEach(callback => {
        try {
            callback(prefs);
        } catch (e) {
            console.error('[UserPrefs] Listener error:', e);
        }
    });
}

// Load preferences from localStorage
function loadLocalPreferences() {
    try {
        const saved = localStorage.getItem('isshub:preferences');
        if (saved) {
            return { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) };
        }
    } catch (e) { }
    return { ...DEFAULT_PREFERENCES };
}

// Initialize cache
cachedPreferences = loadLocalPreferences();

// Export
export {
    getPreferences,
    savePreferences,
    updatePreference,
    setUserLocation,
    setTheme,
    setColorPalette,
    setLanguage,
    setPassNotifications,
    onPreferencesChange,
    loadLocalPreferences,
    DEFAULT_PREFERENCES
};
