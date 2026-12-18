// settings-page.js — logika halaman pengaturan mobile

document.addEventListener('DOMContentLoaded', () => {
    const S = window.mushafSettings;
    const settings = S.loadSettings();

    // ── Terapkan tema ──────────────────────────────────────────────────────────
    document.body.classList.add(`theme-${settings.theme}`);

    // ── Nama qari ──────────────────────────────────────────────────────────────
    const qariNames = {
        '7': 'Al-Afasy', '3': 'As-Sudais', '5': 'Hani Rifai',
        '4': 'Al-Shatri', '2': 'AbdulBaset (M)', '1': 'AbdulBaset (J)',
        '6': 'Al-Husary', '10': 'Ash-Shuraym', '11': 'Al-Tablawi'
    };

    const fontNames = {
        'LPMQ': 'LPMQ', 'Uthmani': 'Uthmanic HAFS', 'KfgqpcHafs': 'KFGQPC Hafs',
        'AmiriQuran': 'Amiri', 'AlQalamQuran': 'Al Qalam', 'ArabType': 'Arab Type'
    };

    // ── Isi nilai awal label ───────────────────────────────────────────────────
    function refreshLabels() {
        const s = S.loadSettings();
        document.getElementById('themeLabel').textContent   = s.theme === 'dark' ? 'Gelap' : 'Terang';
        document.getElementById('fontLabel').textContent    = fontNames[s.arabicFont] || s.arabicFont;
        document.getElementById('fontSizeLabel').textContent = `${s.fontSize}px`;
        document.getElementById('qariLabel').textContent   = qariNames[s.selectedQari] || s.selectedQari;
        document.getElementById('showArabicSetting').checked      = s.showArabic;
        document.getElementById('showTranslationSetting').checked = s.showTranslation;
        document.getElementById('showTafsirSetting').checked      = s.showTafsir;
    }

    refreshLabels();

    // ── Terakhir dibaca ────────────────────────────────────────────────────────
    const lastRead = S.loadLastRead();
    const lrSub = document.getElementById('lastReadSub');
    const lrItem = document.getElementById('itemLastRead');

    if (lastRead) {
        const date = new Date(lastRead.timestamp).toLocaleDateString('id-ID');
        if (lastRead.surah) {
            lrSub.textContent = `Surah ${lastRead.surah}, Ayat ${lastRead.verse} — ${date}`;
            lrItem.addEventListener('click', () => {
                location.href = `surah.html?id=${lastRead.surah}#verse-${lastRead.verse}`;
            });
        } else if (lastRead.type) {
            const label = lastRead.type === 'page' ? 'Halaman' : (lastRead.type === 'juz' ? 'Juz' : 'Hizb');
            lrSub.textContent = `${label} ${lastRead.number} — ${date}`;
            lrItem.addEventListener('click', () => {
                location.href = `page.html?${lastRead.type}=${lastRead.number}`;
            });
        }
    } else {
        lrSub.textContent = 'Belum ada riwayat';
    }

    // ── Toggle switches ────────────────────────────────────────────────────────
    const keyMap = {
        showArabicSetting: 'showArabic',
        showTranslationSetting: 'showTranslation',
        showTafsirSetting: 'showTafsir'
    };

    Object.keys(keyMap).forEach(id => {
        document.getElementById(id).addEventListener('change', e => {
            const s = S.loadSettings();
            s[keyMap[id]] = e.target.checked;
            S.saveSettings(s);
        });
    });

    // ── Hapus data ─────────────────────────────────────────────────────────────
    document.getElementById('itemReset').addEventListener('click', () => {
        if (confirm('Hapus semua data tersimpan dan reset pengaturan ke default?')) {
            localStorage.clear();
            location.reload();
        }
    });

    // ══ MODAL TEMA ═════════════════════════════════════════════════════════════
    document.getElementById('itemTema').addEventListener('click', () => {
        const s = S.loadSettings();
        document.querySelector(`input[name="themeRadio"][value="${s.theme}"]`).checked = true;
        openModal('modalTema');
    });

    document.querySelectorAll('input[name="themeRadio"]').forEach(r => {
        r.addEventListener('change', e => {
            S.setTheme(e.target.value);
            document.body.className = document.body.className.replace(/theme-\w+/, '');
            document.body.classList.add(`theme-${e.target.value}`);
            refreshLabels();
        });
    });

    // ══ MODAL FONT ═════════════════════════════════════════════════════════════
    document.getElementById('itemFont').addEventListener('click', () => {
        const s = S.loadSettings();
        const r = document.querySelector(`input[name="fontRadio"][value="${s.arabicFont}"]`);
        if (r) r.checked = true;
        updateFontPreviewModal(s.arabicFont);
        openModal('modalFont');
    });

    document.querySelectorAll('input[name="fontRadio"]').forEach(r => {
        r.addEventListener('change', e => {
            S.setArabicFont(e.target.value);
            updateFontPreviewModal(e.target.value);
            refreshLabels();
        });
    });

    function updateFontPreviewModal(font) {
        const el = document.getElementById('fontPreviewModal');
        if (el) el.style.fontFamily = `'${font}', serif`;
    }

    // ══ MODAL UKURAN FONT ══════════════════════════════════════════════════════
    document.getElementById('itemFontSize').addEventListener('click', () => {
        const s = S.loadSettings();
        const slider = document.getElementById('fontSizeSlider');
        const val    = document.getElementById('fontSizeSliderVal');
        const prev   = document.getElementById('fontSizePreview');
        slider.value = s.fontSize;
        val.textContent = `${s.fontSize}px`;
        if (prev) prev.style.fontSize = `${s.fontSize}px`;
        openModal('modalFontSize');
    });

    document.getElementById('fontSizeSlider').addEventListener('input', e => {
        const size = e.target.value;
        document.getElementById('fontSizeSliderVal').textContent = `${size}px`;
        const prev = document.getElementById('fontSizePreview');
        if (prev) prev.style.fontSize = `${size}px`;
        S.setArabicFontSize(size);
        refreshLabels();
    });

    // ══ MODAL QARI ═════════════════════════════════════════════════════════════
    document.getElementById('itemQari').addEventListener('click', () => {
        const s = S.loadSettings();
        const r = document.querySelector(`input[name="qariRadio"][value="${s.selectedQari}"]`);
        if (r) r.checked = true;
        openModal('modalQari');
    });

    document.querySelectorAll('input[name="qariRadio"]').forEach(r => {
        r.addEventListener('change', e => {
            S.setQari(e.target.value);
            refreshLabels();
        });
    });
});

// ── Modal helpers ──────────────────────────────────────────────────────────────
function openModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add('open');
}

function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove('open');
}

// Tutup modal saat klik backdrop
document.querySelectorAll('.settings-modal').forEach(m => {
    m.addEventListener('click', e => {
        if (e.target === m) m.classList.remove('open');
    });
});
