// Pengaturan default
const defaultSettings = {
    fontSize: 24,
    arabicFont: 'LPMQ',
    showArabic: true,
    showTranslation: true,
    showTafsir: false,
    selectedQari: '7',
    theme: 'light',
    lastRead: null,
    viewMode: 'list'  // 'list' = per ayat, 'mushaf' = tampilan mushaf madinah
};

// Fungsi untuk memuat pengaturan
function loadSettings() {
    try {
        const savedSettings = localStorage.getItem('mushafSettings');
        return savedSettings ? { ...defaultSettings, ...JSON.parse(savedSettings) } : { ...defaultSettings };
    } catch (error) {
        console.error('Error loading settings:', error);
        return { ...defaultSettings };
    }
}

// Fungsi untuk menyimpan pengaturan
function saveSettings(settings) {
    try {
        localStorage.setItem('mushafSettings', JSON.stringify(settings));
    } catch (error) {
        console.error('Error saving settings:', error);
    }
}

// Fungsi untuk menyimpan terakhir dibaca
function saveLastRead(surahId, verseNumber) {
    try {
        const settings = loadSettings();
        settings.lastRead = {
            surah: parseInt(surahId),
            verse: parseInt(verseNumber),
            timestamp: new Date().toISOString()
        };
        saveSettings(settings);
        // Juga simpan ke localStorage terpisah agar mudah diakses
        localStorage.setItem('lastRead', JSON.stringify(settings.lastRead));
    } catch (error) {
        console.error('Error saving last read:', error);
    }
}

// Fungsi untuk memuat terakhir dibaca
function loadLastRead() {
    try {
        const settings = loadSettings();
        return settings.lastRead || JSON.parse(localStorage.getItem('lastRead') || 'null');
    } catch (error) {
        console.error('Error loading last read:', error);
        return null;
    }
}

// Fungsi untuk mengatur ukuran font Arab
function setArabicFontSize(size) {
    try {
        const settings = loadSettings();
        settings.fontSize = parseInt(size);
        saveSettings(settings);
        applySettings();
    } catch (error) {
        console.error('Error setting font size:', error);
    }
}

// Fungsi untuk mengatur font Arab
function setArabicFont(font) {
    try {
        const settings = loadSettings();
        settings.arabicFont = font;
        saveSettings(settings);
        applySettings();
    } catch (error) {
        console.error('Error setting font:', error);
    }
}

// Fungsi untuk mengatur tema
function setTheme(theme) {
    try {
        const settings = loadSettings();
        settings.theme = theme;
        saveSettings(settings);

        document.body.classList.remove('theme-light', 'theme-dark');
        document.body.classList.add(`theme-${theme}`);

        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.checked = theme === 'dark';
        }
    } catch (error) {
        console.error('Error setting theme:', error);
    }
}

// Fungsi untuk mengatur Qari
function setQari(qariId) {
    try {
        const settings = loadSettings();
        settings.selectedQari = String(qariId);
        saveSettings(settings);
    } catch (error) {
        console.error('Error setting qari:', error);
    }
}

// Fungsi untuk menerapkan pengaturan ke halaman
function applySettings() {
    try {
        const settings = loadSettings();

        // Terapkan ukuran font Arab
        document.documentElement.style.setProperty('--arabic-font-size', `${settings.fontSize}px`);

        // Terapkan font Arab
        document.documentElement.style.setProperty('--arabic-font-family', settings.arabicFont);

        // Terapkan tema (hindari rekursi)
        document.body.classList.remove('theme-light', 'theme-dark');
        document.body.classList.add(`theme-${settings.theme}`);

        // Terapkan visibilitas teks Arab
        document.querySelectorAll('.arabic-text').forEach(el => {
            el.style.display = settings.showArabic ? '' : 'none';
        });

        // Terapkan visibilitas terjemahan
        document.querySelectorAll('.verse-translation').forEach(el => {
            el.style.display = settings.showTranslation ? '' : 'none';
        });

        // Terapkan visibilitas tafsir
        document.querySelectorAll('.verse-tafsir').forEach(el => {
            el.style.display = settings.showTafsir ? '' : 'none';
        });

    } catch (error) {
        console.error('Error applying settings:', error);
    }
}

// Export semua fungsi ke window.mushafSettings
window.mushafSettings = {
    loadSettings,
    saveSettings,
    saveLastRead,
    loadLastRead,
    setArabicFontSize,
    setArabicFont,
    setTheme,
    setQari,
    applySettings,
    defaultSettings
};

// Terapkan pengaturan saat script dimuat
(function() {
    try {
        const settings = loadSettings();
        document.documentElement.style.setProperty('--arabic-font-size', `${settings.fontSize}px`);
        document.documentElement.style.setProperty('--arabic-font-family', settings.arabicFont);
        // Tema diterapkan setelah DOM siap
        document.addEventListener('DOMContentLoaded', () => {
            document.body.classList.add(`theme-${settings.theme}`);
        });
    } catch (e) {
        console.error('Error in settings init:', e);
    }
})();
