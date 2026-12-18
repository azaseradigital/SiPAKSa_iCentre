/* ═══════════════════════════════════════════════════════════════════
   PAGE-IMAGE.JS — Mushaf Digital: QCF V2 Font + mushaf-layout JSON
   
   Renders a pixel-perfect digital mushaf using:
   - Line-by-line layout data from zonetecde/mushaf-layout
   - QCF V2 per-page fonts from verses.quran.foundation
   
   No images needed. Typography matches printed mushaf exactly.
═══════════════════════════════════════════════════════════════════ */

/* ── Constants ── */
const LAYOUT_CDN    = 'https://raw.githubusercontent.com/zonetecde/mushaf-layout/refs/heads/main/mushaf';
const FONT_CDN      = 'https://verses.quran.foundation/fonts/quran/hafs/v2/woff2';
const FALLBACK_FONT_URL = 'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2';
const API_QURAN_COM = 'https://api.quran.com/api/v4';
const API_CLOUD     = 'https://api.alquran.cloud/v1';
const TOTAL_PAGES   = 604;

const AUDIO_CDN = 'https://verses.quran.foundation';

const QARIS = [
    { id: 'Alafasy/mp3',                    name: 'Misyari Rasyid Al-Afasi' },
    { id: 'AbdulBaset/Murattal/mp3',         name: 'Abdul Basit Abdus Samad' },
    { id: 'Abdurrahmaan_As-Sudais/mp3',      name: 'Abdul Rahman Al-Sudais' },
    { id: 'AbuBakr_Ash-Shaatree/mp3',        name: 'Abu Bakr Al-Shatri' },
    { id: 'Husary/mp3',                      name: 'Mahmoud Khalil Al-Husary' },
    { id: 'Minshawi_Murattal/mp3',           name: 'Mohamed Siddiq Al-Minshawi' },
];

/* ── State ── */
let state = {
    currentPage:  1,
    pageData:     null,
    surahs:       [],
    currentVerse: null,   // "surah:verse" e.g. "2:3"
    currentQari:  QARIS[0],
    audio:        null,
    isPlaying:    false,
    isRepeat:     false,
    fontLoaded:   false,
    bookmarks:    JSON.parse(localStorage.getItem('mq_bookmarks') || '[]'),
};

/* Track which QCF fonts are already loaded */
const loadedFonts = new Set();

/* ── Shorthand ── */
function $(id) { return document.getElementById(id); }

/* ── Zero-pad to 3 digits ── */
function pad3(n) { return String(n).padStart(3, '0'); }

/* ── Escape HTML ── */
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/* ══════════════════════════════════════════════════════════════════
   CSS INJECTION
══════════════════════════════════════════════════════════════════ */
function injectStyles() {
    if ($('mq-mushaf-page-styles')) return;
    const style = document.createElement('style');
    style.id = 'mq-mushaf-page-styles';
    style.textContent = `
/* Hide image wrapper, show text mushaf */
.mq-mushaf-wrapper { display: none !important; }
#mqPageImage      { display: none !important; }
#mqAyahOverlay    { display: none !important; }

#mqMushafPage {
    max-width: 460px;
    margin: 0 auto;
    padding: 14px 10px 18px;
    background: #fffdf8;
    border: 1px solid #ddd0b8;
    border-radius: 4px;
    box-shadow: 0 0 0 4px rgba(201,168,76,0.1), 0 4px 24px rgba(0,0,0,0.12);
    position: relative;
}

/* Inner gold border */
#mqMushafPage::before {
    content: '';
    position: absolute;
    inset: 5px;
    border: 1px solid rgba(201,168,76,0.25);
    border-radius: 2px;
    pointer-events: none;
}

.mq-page-line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    direction: rtl;
    margin: 0;
    padding: 0 2px;
    flex-wrap: nowrap;
    overflow: hidden;
    width: 100%;
}

/* Baris pendek (sedikit kata) — rata tengah, tidak di-stretch */
.mq-page-line.line-short {
    justify-content: center;
}

/* Halaman Al-Fatihah & Al-Baqarah (hal 1 & 2) — semua baris center */
#mqMushafPage.page-1 .mq-page-line,
#mqMushafPage.page-2 .mq-page-line {
    justify-content: center !important;
}

.mq-line-surah-header {
    justify-content: center;
    margin: 6px 0 3px;
    padding: 5px 10px;
    border-top: 1px solid rgba(201,168,76,0.4);
    border-bottom: 1px solid rgba(201,168,76,0.4);
    background: rgba(201,168,76,0.06);
}

.mq-surah-name {
    font-family: 'UthmanicHafs', 'Traditional Arabic', serif;
    font-size: 0.9rem;
    color: #1a6b3c;
    font-weight: 700;
    direction: rtl;
    text-align: center;
}

.mq-line-basmala {
    justify-content: center;
    margin: 2px 0;
}

.mq-word {
    display: inline-block;
    cursor: pointer;
    padding: 0;
    border-radius: 3px;
    transition: background 0.15s;
    line-height: 1.75;
    white-space: nowrap;
    flex-shrink: 0;
}
.mq-word:hover { background: rgba(26,107,60,0.1); }

/* Verse highlight states */
.mq-word.verse-active {
    background: rgba(201,168,76,0.25);
    border-radius: 2px;
}
.mq-word.verse-playing {
    background: rgba(26,107,60,0.18);
    animation: mqWordPulse 1.8s ease-in-out infinite;
}
@keyframes mqWordPulse {
    0%, 100% { background: rgba(26,107,60,0.18); }
    50%       { background: rgba(26,107,60,0.32); }
}

/* Font loading state */
.mq-word.font-loading {
    font-family: 'UthmanicHafs', 'Traditional Arabic', serif !important;
    opacity: 0.75;
}

/* Page number display */
.mq-page-number-display {
    text-align: center;
    font-size: 0.7rem;
    color: #7a6a58;
    margin-top: 10px;
    font-family: 'Plus Jakarta Sans', sans-serif;
    letter-spacing: 0.05em;
}

/* Mushaf container: no extra padding */
.mq-mushaf-container {
    padding: 10px 8px 0 !important;
}

/* Responsive: scale font with viewport on small screens */
@media (max-width: 380px) {
    .mq-word { font-size: 1.15rem !important; }
}
@media (min-width: 480px) {
    #mqMushafPage { padding: 18px 14px 22px; }
    .mq-word { font-size: 1.5rem !important; }
}
    `;
    document.head.appendChild(style);
}

/* ══════════════════════════════════════════════════════════════════
   FONT LOADING
══════════════════════════════════════════════════════════════════ */

/** Load UthmanicHafs fallback font so text shows immediately */
async function loadUthmanicFont() {
    try {
        if (document.fonts.check('1em UthmanicHafs')) return; // already loaded
        const ff = new FontFace('UthmanicHafs', `url('${FALLBACK_FONT_URL}')`);
        ff.display = 'swap';
        await ff.load();
        document.fonts.add(ff);
        console.log('✓ UthmanicHafs fallback loaded');
    } catch (e) {
        console.warn('UthmanicHafs load failed:', e.message);
    }
}

/** Load QCF V2 per-page font */
async function loadQcfFont(pageNum) {
    const fontName = `p${pageNum}-v2`;
    if (loadedFonts.has(fontName)) return;

    try {
        const ff = new FontFace(fontName, `url('${FONT_CDN}/p${pageNum}.woff2')`);
        ff.display = 'block';
        await ff.load();
        document.fonts.add(ff);
        loadedFonts.add(fontName);
        console.log(`✓ QCF font loaded: ${fontName}`);
    } catch (e) {
        console.warn(`QCF font failed for page ${pageNum}:`, e.message);
        throw e;
    }
}

/* ══════════════════════════════════════════════════════════════════
   INIT
══════════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', async () => {
    console.log('%c📖 Mushaf Digital — QCF V2 Mode', 'color:#1a6b3c;font-size:14px;font-weight:bold;');

    // Inject CSS
    injectStyles();

    // Parse URL param
    const params = new URLSearchParams(location.search);
    state.currentPage = Math.min(TOTAL_PAGES, Math.max(1, parseInt(params.get('page')) || 1));

    // Setup slider range
    const slider = $('mqPageSlider');
    if (slider) { slider.min = 1; slider.max = TOTAL_PAGES; slider.value = state.currentPage; }

    // Load fallback font first (non-blocking but awaited for initial render quality)
    loadUthmanicFont();

    // Load surah list non-blocking
    loadSurahList().then(() => {
        buildSurahSelect();
        updatePageSurahName();
    });

    // Build qari panel
    buildQariList();

    // Swipe navigation
    setupSwipe();

    // Close all panels
    closeAllPanels();

    // Load first page
    await loadPage(state.currentPage);
});

/* ══════════════════════════════════════════════════════════════════
   SURAH LIST
══════════════════════════════════════════════════════════════════ */
async function loadSurahList() {
    try {
        const res = await fetch(`${API_QURAN_COM}/chapters?language=id`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        state.surahs = data.chapters || [];
        console.log(`✓ ${state.surahs.length} surahs loaded`);
    } catch (e) {
        console.warn('Surah list error:', e.message);
    }
}

/* ══════════════════════════════════════════════════════════════════
   LOAD PAGE
══════════════════════════════════════════════════════════════════ */
async function loadPage(pageNum) {
    showLoading(true);
    showError('');
    state.currentPage = pageNum;
    state.fontLoaded  = false;

    try {
        // Fetch layout JSON
        const url = `${LAYOUT_CDN}/page-${pad3(pageNum)}.json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Layout fetch failed: HTTP ${res.status}`);
        state.pageData = await res.json();

        console.log(`✓ Layout loaded: page ${pageNum}, ${state.pageData.lines.length} lines`);

        // Render with fallback font immediately
        renderMushafPage();

        // Update navigation UI
        updateSliderUI(pageNum);
        updatePageSurahName();

        showLoading(false);

        // Load QCF font in background, then swap glyphs
        loadQcfFont(pageNum).then(() => {
            state.fontLoaded = true;
            updateWordFonts();
        }).catch(() => {
            // QCF failed — fallback font stays, acceptable degradation
            console.warn('Continuing with fallback font for page', pageNum);
        });

    } catch (e) {
        console.error('loadPage error:', e);
        showLoading(false);
        showError(`Gagal memuat halaman ${pageNum}.\n${e.message || ''}\nPeriksa koneksi internet Anda.`);
    }
}

/* ══════════════════════════════════════════════════════════════════
   RENDER MUSHAF PAGE
══════════════════════════════════════════════════════════════════ */
function renderMushafPage() {
    if (!state.pageData) return;

    const container = $('mqMushafContainer');
    if (!container) return;

    // Show container
    container.style.display = 'block';

    // Find or create #mqMushafPage
    let page = $('mqMushafPage');
    if (!page) {
        page = document.createElement('div');
        page.id = 'mqMushafPage';
        page.setAttribute('role', 'document');
        page.setAttribute('aria-label', `Mushaf halaman ${state.currentPage}`);
        container.appendChild(page);
    }
    page.innerHTML = '';
    page.className = '';                        // reset classes
    page.classList.add(`page-${state.currentPage}`);  // e.g. page-1, page-2

    const fontName = `p${state.currentPage}-v2`;

    // Hitung rata-rata kata per baris untuk halaman ini
    const textLines = state.pageData.lines.filter(l => l.type === 'text' && l.words?.length > 0);
    const avgWords = textLines.length
        ? textLines.reduce((s, l) => s + l.words.length, 0) / textLines.length
        : 8;
    // Threshold: baris dianggap "pendek" jika kata < 60% rata-rata halaman
    const shortThreshold = Math.max(3, Math.floor(avgWords * 0.6));

    state.pageData.lines.forEach(line => {
        const lineDiv = document.createElement('div');
        lineDiv.className = 'mq-page-line';

        if (line.type === 'surah-header') {
            // ── Surah header ──
            lineDiv.classList.add('mq-line-surah-header');
            const span = document.createElement('span');
            span.className = 'mq-surah-name';
            span.textContent = line.text || '';
            lineDiv.appendChild(span);

        } else if (line.type === 'basmala') {
            // ── Basmala ──
            lineDiv.classList.add('mq-line-basmala');
            const span = document.createElement('span');
            span.className = 'mq-word' + (state.fontLoaded ? '' : ' font-loading');
            span.dataset.codeV2 = line.qpcV2 || '';
            span.setAttribute('aria-label', 'بسم الله الرحمن الرحيم');

            if (state.fontLoaded) {
                span.style.fontFamily = `'${fontName}', 'UthmanicHafs', serif`;
                span.style.fontSize   = '1.45rem';
                span.innerHTML = line.qpcV2 || '';
            } else {
                span.style.fontFamily = "'UthmanicHafs', 'Traditional Arabic', serif";
                span.style.fontSize   = '1.2rem';
                span.textContent = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
            }
            lineDiv.appendChild(span);

        } else if (line.type === 'text') {
            // ── Text line with clickable words ──
            if (!line.words || line.words.length === 0) {
                // Fallback: render raw text
                lineDiv.classList.add('line-short');
                const span = document.createElement('span');
                span.style.fontFamily = "'UthmanicHafs', 'Traditional Arabic', serif";
                span.style.fontSize   = '1.1rem';
                span.textContent = line.text || '';
                lineDiv.appendChild(span);
            } else {
                line.words.forEach(word => {
                    // Parse location "S:V:W"
                    const parts = (word.location || '').split(':');
                    const surah = parts[0] || '0';
                    const verse = parts[1] || '0';
                    const wordIdx = parts[2] || '0';

                    const span = document.createElement('span');
                    span.className = 'mq-word' + (state.fontLoaded ? '' : ' font-loading');
                    span.dataset.surah   = surah;
                    span.dataset.verse   = verse;
                    span.dataset.word    = wordIdx;
                    span.dataset.codeV2  = word.qpcV2 || '';
                    span.setAttribute('role', 'button');
                    span.setAttribute('tabindex', '0');
                    span.setAttribute('aria-label', `Ayat ${surah}:${verse}`);

                    if (state.fontLoaded) {
                        span.style.fontFamily = `'${fontName}', 'UthmanicHafs', serif`;
                        span.style.fontSize   = '1.35rem';
                        span.innerHTML = word.qpcV2 || '';
                    } else {
                        span.style.fontFamily = "'UthmanicHafs', 'Traditional Arabic', serif";
                        span.style.fontSize   = '1.1rem';
                        span.textContent = word.word || word.qpcV2 || '';
                    }

                    // Click handler
                    span.addEventListener('click', () => onVerseClick(surah, verse));
                    span.addEventListener('keydown', e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onVerseClick(surah, verse);
                        }
                    });

                    lineDiv.appendChild(span);
                });

                // Baris pendek (di bawah threshold dinamis): rata tengah
                if (line.words.length <= shortThreshold) {
                    lineDiv.classList.add('line-short');
                }
            }
        }

        page.appendChild(lineDiv);
    });

    // Page number at bottom
    const pageNumDiv = document.createElement('div');
    pageNumDiv.className = 'mq-page-number-display';
    pageNumDiv.textContent = `— ${state.currentPage} —`;
    page.appendChild(pageNumDiv);

    // If font already loaded (e.g. cached), apply immediately
    if (state.fontLoaded) {
        updateWordFonts();
    }

    // Re-apply current verse highlight if any
    if (state.currentVerse) {
        const [s, v] = state.currentVerse.split(':');
        highlightVerse(s, v);
    }
}

/* ══════════════════════════════════════════════════════════════════
   FONT SWAP — replace fallback text with QCF glyphs
══════════════════════════════════════════════════════════════════ */
function updateWordFonts() {
    const fontName = `p${state.currentPage}-v2`;
    const fontStyle = `'${fontName}', 'UthmanicHafs', serif`;

    // Swap all word spans (text lines)
    document.querySelectorAll('#mqMushafPage .mq-word.font-loading').forEach(span => {
        const code = span.dataset.codeV2;
        if (code) {
            span.style.fontFamily = fontStyle;
            span.style.fontSize   = '1.35rem';
            span.innerHTML = code;   // MUST use innerHTML for QCF glyphs
        }
        span.classList.remove('font-loading');
    });

    // Swap basmala spans (they also have font-loading when QCF wasn't ready)
    document.querySelectorAll('#mqMushafPage .mq-line-basmala .mq-word').forEach(span => {
        const code = span.dataset.codeV2;
        if (code) {
            span.style.fontFamily = fontStyle;
            span.style.fontSize   = '1.45rem';
            span.innerHTML = code;
        }
        span.classList.remove('font-loading');
    });

    console.log(`✓ Font swapped to ${fontName}`);
}

/* ══════════════════════════════════════════════════════════════════
   VERSE INTERACTION
══════════════════════════════════════════════════════════════════ */
function onVerseClick(surah, verse) {
    surah = String(surah);
    verse = String(verse);
    state.currentVerse = `${surah}:${verse}`;
    updateVerseLabel(surah, verse);
    updateBookmarkBtn();
    highlightVerse(surah, verse);
    playVerse(surah, verse);
}

function highlightVerse(surah, verse) {
    // Remove active from all words
    document.querySelectorAll('#mqMushafPage .mq-word').forEach(w => w.classList.remove('verse-active'));
    // Add active to matching verse words
    document.querySelectorAll(
        `#mqMushafPage .mq-word[data-surah="${surah}"][data-verse="${verse}"]`
    ).forEach(w => w.classList.add('verse-active'));
}

function highlightPlayingVerse(surah, verse) {
    // Remove playing from all words
    document.querySelectorAll('#mqMushafPage .mq-word').forEach(w => w.classList.remove('verse-playing'));
    // Add playing to matching verse words
    const words = document.querySelectorAll(
        `#mqMushafPage .mq-word[data-surah="${surah}"][data-verse="${verse}"]`
    );
    words.forEach(w => w.classList.add('verse-playing'));
    // Scroll first word into view
    if (words.length > 0) {
        words[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

/* ══════════════════════════════════════════════════════════════════
   AUDIO
══════════════════════════════════════════════════════════════════ */
function playVerse(surah, verse) {
    // verses.quran.foundation format: /{qari_path}/{pad3(surah)}{pad3(verse)}.mp3
    const url = `${AUDIO_CDN}/${state.currentQari.id}/${pad3(surah)}${pad3(verse)}.mp3`;
    console.log('Playing:', url);

    // Stop existing audio cleanly
    if (state.audio) {
        state.audio.pause();
        state.audio.onended = null;
        state.audio.onerror = null;
        state.audio = null;
    }
    state.isPlaying = false;

    const audio = new Audio();
    audio.preload = 'auto';
    // JANGAN set crossOrigin — ini yang menyebabkan CORS preflight gagal
    state.audio = audio;

    audio.addEventListener('play', () => {
        state.isPlaying = true;
        openPlayer();
        updatePlayerUI(surah, verse);
        highlightPlayingVerse(surah, verse);
        setPlayBtnIcon(true);
    });

    audio.addEventListener('pause', () => {
        state.isPlaying = false;
        setPlayBtnIcon(false);
        document.querySelectorAll('#mqMushafPage .mq-word').forEach(w => w.classList.remove('verse-playing'));
    });

    audio.addEventListener('ended', () => {
        state.isPlaying = false;
        setPlayBtnIcon(false);
        document.querySelectorAll('#mqMushafPage .mq-word').forEach(w => w.classList.remove('verse-playing'));
        if (state.isRepeat) {
            playVerse(surah, verse);
        } else {
            playNextVerse();
        }
    });

    audio.addEventListener('timeupdate', () => {
        if (audio.duration) {
            const pct = (audio.currentTime / audio.duration) * 100;
            const fill = $('mqProgressFill');
            if (fill) fill.style.width = pct + '%';
        }
    });

    audio.addEventListener('error', (e) => {
        const code = audio.error ? audio.error.code : '?';
        console.error(`Audio error [${code}]:`, url);
        // Jangan cascade ke ayat berikutnya saat error
        state.isPlaying = false;
        setPlayBtnIcon(false);
        toast('Audio tidak tersedia');
    });

    // Set src AFTER attaching listeners, then play
    audio.src = url;
    audio.load();
    audio.play().catch(e => {
        console.error('play() rejected:', e.message);
        if (e.name === 'NotAllowedError') {
            toast('Tap ayat untuk memutar audio');
        } else {
            toast('Gagal memutar audio');
        }
    });
}

function setPlayBtnIcon(playing) {
    const btn = $('mqBtnPlay');
    if (btn) btn.innerHTML = playing ? '<i class="fas fa-pause"></i>' : '<i class="fas fa-play"></i>';
    const actBtn = $('btnPlay');
    if (actBtn) {
        const icon = actBtn.querySelector('i');
        if (icon) icon.className = playing ? 'fas fa-pause-circle' : 'fas fa-play-circle';
    }
}

/* ── Get ordered unique verses from current page ── */
function getPageVerses() {
    if (!state.pageData) return [];
    const seen = new Set();
    const result = [];
    for (const line of state.pageData.lines) {
        if (line.type !== 'text' || !line.words) continue;
        for (const word of line.words) {
            const parts = (word.location || '').split(':');
            const surah = parts[0];
            const verse = parts[1];
            if (!surah || !verse) continue;
            const key = `${surah}:${verse}`;
            if (!seen.has(key)) {
                seen.add(key);
                result.push({ surah, verse });
            }
        }
    }
    return result;
}

function playNextVerse() {
    const verses = getPageVerses();
    if (!verses.length) return;

    if (!state.currentVerse) {
        const first = verses[0];
        onVerseClick(first.surah, first.verse);
        return;
    }

    const idx = verses.findIndex(v => `${v.surah}:${v.verse}` === state.currentVerse);
    if (idx >= 0 && idx < verses.length - 1) {
        const next = verses[idx + 1];
        onVerseClick(next.surah, next.verse);
    } else if (state.currentPage < TOTAL_PAGES) {
        navigate(1);
    }
}

function playPrevVerse() {
    const verses = getPageVerses();
    if (!verses.length) return;

    if (!state.currentVerse) return;

    const idx = verses.findIndex(v => `${v.surah}:${v.verse}` === state.currentVerse);
    if (idx > 0) {
        const prev = verses[idx - 1];
        onVerseClick(prev.surah, prev.verse);
    } else if (state.currentPage > 1) {
        navigate(-1);
    }
}

/* ══════════════════════════════════════════════════════════════════
   PLAYER CONTROLS
══════════════════════════════════════════════════════════════════ */
function playerTogglePlay() {
    if (!state.audio) {
        // Play first verse of page
        const verses = getPageVerses();
        if (verses.length > 0) {
            onVerseClick(verses[0].surah, verses[0].verse);
        }
        return;
    }
    if (state.isPlaying) {
        state.audio.pause();
    } else {
        state.audio.play().catch(() => toast('Gagal memutar audio'));
    }
}

function playerPrev() {
    playPrevVerse();
}

function playerNext() {
    playNextVerse();
}

function playerToggleRepeat() {
    state.isRepeat = !state.isRepeat;
    const btn = $('mqBtnRepeat');
    if (btn) btn.classList.toggle('on', state.isRepeat);
    toast(state.isRepeat ? 'Ulangi: Aktif' : 'Ulangi: Nonaktif');
}

function togglePlayCurrent() {
    playerTogglePlay();
}

function openPlayer() {
    const bar = $('mqPlayerBar');
    if (bar) bar.classList.add('open');
    document.body.classList.add('player-open');
}

function closePlayer() {
    const bar = $('mqPlayerBar');
    if (bar) bar.classList.remove('open');
    document.body.classList.remove('player-open');
    if (state.audio) {
        state.audio.pause();
    }
}

/* ══════════════════════════════════════════════════════════════════
   TRANSLATION PANEL
══════════════════════════════════════════════════════════════════ */
async function toggleTranslation() {
    const panel = $('mqTransPanel');
    if (panel && panel.classList.contains('open')) {
        closeTransPanel();
        return;
    }

    try {
        showLoading(true);
        const res = await fetch(`${API_CLOUD}/page/${state.currentPage}/id.indonesian`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        showLoading(false);

        if (!data.data || !data.data.ayahs) throw new Error('Format tidak dikenali');

        const ayahs = data.data.ayahs;
        const titleEl = $('mqTransTitle');
        if (titleEl) titleEl.textContent = `Terjemahan — Hal. ${state.currentPage}`;

        const content = $('mqTransContent');
        if (content) {
            content.innerHTML = ayahs.map(a => `
                <div class="mq-trans-item" data-surah="${a.surah.number}" data-ayah="${a.numberInSurah}">
                    <div class="mq-trans-key">${a.surah.number}:${a.numberInSurah} — ${escapeHtml(a.surah.englishName)}</div>
                    <div class="mq-trans-text">${escapeHtml(a.text)}</div>
                </div>
            `).join('');
        }

        openTransPanel();

        // Scroll to current verse if selected
        if (state.currentVerse && content) {
            const [s, v] = state.currentVerse.split(':');
            const target = content.querySelector(`[data-surah="${s}"][data-ayah="${v}"]`);
            if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
        }

    } catch (e) {
        showLoading(false);
        console.error('Translation error:', e);
        toast('Gagal memuat terjemahan');
    }
}

function openTransPanel() {
    $('mqTransPanel')?.classList.add('open');
    $('mqOverlay')?.classList.add('open');
    $('btnTranslation')?.classList.add('active');
}

function closeTransPanel() {
    $('mqTransPanel')?.classList.remove('open');
    $('btnTranslation')?.classList.remove('active');
    if (!$('mqQariPanel')?.classList.contains('open')) {
        $('mqOverlay')?.classList.remove('open');
    }
}

/* ── Tafsir ── */
function openTafsir() {
    if (!state.currentVerse) {
        toast('Pilih ayat terlebih dahulu');
        return;
    }
    window.open(`https://quran.com/${state.currentVerse.replace(':', '/')}`, '_blank');
}

/* ══════════════════════════════════════════════════════════════════
   QARI PANEL
══════════════════════════════════════════════════════════════════ */
function buildQariList() {
    const list = $('mqQariList');
    if (!list) return;
    list.innerHTML = QARIS.map(q => `
        <div class="mq-qari-item${q.id === state.currentQari.id ? ' active' : ''}"
             onclick="selectQari('${q.id}')"
             role="option"
             aria-selected="${q.id === state.currentQari.id}"
             tabindex="0">
            <div class="mq-qari-avatar"><i class="fas fa-user" aria-hidden="true"></i></div>
            <span>${escapeHtml(q.name)}</span>
        </div>
    `).join('');
}

function toggleQariPanel() {
    const panel = $('mqQariPanel');
    if (!panel) return;
    if (panel.classList.contains('open')) {
        closeQariPanel();
    } else {
        panel.classList.add('open');
        $('mqOverlay')?.classList.add('open');
    }
}

function closeQariPanel() {
    $('mqQariPanel')?.classList.remove('open');
    if (!$('mqTransPanel')?.classList.contains('open')) {
        $('mqOverlay')?.classList.remove('open');
    }
}

function selectQari(qariId) {
    const qari = QARIS.find(q => q.id === qariId);
    if (!qari) return;
    state.currentQari = qari;
    buildQariList();
    closeQariPanel();
    const qariEl = $('mqPlayerQari');
    if (qariEl) qariEl.textContent = qari.name;
    toast(`Qari: ${qari.name}`);

    // Replay current verse with new qari
    if (state.currentVerse) {
        const [s, v] = state.currentVerse.split(':');
        playVerse(s, v);
    }
}

/* ══════════════════════════════════════════════════════════════════
   BOOKMARK
══════════════════════════════════════════════════════════════════ */
function toggleBookmarkCurrent() {
    if (!state.currentVerse) {
        toast('Pilih ayat terlebih dahulu');
        return;
    }
    const key = state.currentVerse;
    const idx = state.bookmarks.findIndex(b => b.vKey === key);
    if (idx >= 0) {
        state.bookmarks.splice(idx, 1);
        toast('Bookmark dihapus');
    } else {
        // Find surah name from page data
        let surahName = '';
        if (state.pageData) {
            for (const line of state.pageData.lines) {
                if (line.type === 'surah-header') {
                    surahName = line.text || '';
                    break;
                }
            }
        }
        state.bookmarks.push({
            vKey:      key,
            page:      state.currentPage,
            surahName: surahName,
            ts:        Date.now(),
        });
        toast('Bookmark ditambahkan');
    }
    localStorage.setItem('mq_bookmarks', JSON.stringify(state.bookmarks));
    updateBookmarkBtn();
}

function updateBookmarkBtn() {
    const isBookmarked = state.bookmarks.some(b => b.vKey === state.currentVerse);
    const btn = $('btnBookmark');
    if (btn) {
        btn.classList.toggle('active', isBookmarked);
        const icon = btn.querySelector('i');
        if (icon) icon.className = isBookmarked ? 'fas fa-bookmark' : 'far fa-bookmark';
    }
}

/* ══════════════════════════════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════════════════════════════ */
function navigate(delta) {
    const next = state.currentPage + delta;
    if (next < 1 || next > TOTAL_PAGES) return;
    state.currentPage = next;
    loadPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function onSliderInput(val) {
    const n = parseInt(val);
    const pageNumEl = $('mqPageNum');
    if (pageNumEl) pageNumEl.textContent = n;
    // Preview surah name while dragging (best-effort from current data)
    const el = $('mqPageSurahName');
    if (el && state.currentPage !== n) el.textContent = '';
}

function onSliderChange(val) {
    const n = parseInt(val);
    state.currentPage = n;
    loadPage(n);
}

/* ── Surah select ── */
function buildSurahSelect() {
    const sel = $('surahSelect');
    if (!sel || !state.surahs.length) return;
    sel.innerHTML = state.surahs.map(s =>
        `<option value="${s.id}">${s.id}. ${escapeHtml(s.name_simple)}</option>`
    ).join('');
    // Set current value from page data
    if (state.pageData) {
        for (const line of state.pageData.lines) {
            if (line.type === 'text' && line.words && line.words.length > 0) {
                const surahNum = line.words[0].location.split(':')[0];
                if (surahNum) { sel.value = surahNum; break; }
            }
        }
    }
}

async function onSurahSelectChange(surahId) {
    surahId = parseInt(surahId);
    try {
        const res = await fetch(`${API_QURAN_COM}/chapters/${surahId}?language=id`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const firstPage = data.chapter?.pages?.[0] || 1;
        state.currentPage = firstPage;
        loadPage(firstPage);
    } catch (e) {
        console.error('Surah select error:', e);
        toast('Gagal memuat surah');
    }
}

/* ══════════════════════════════════════════════════════════════════
   UI HELPERS
══════════════════════════════════════════════════════════════════ */
function updateSliderUI(pageNum) {
    const slider    = $('mqPageSlider');
    const pageNumEl = $('mqPageNum');
    if (slider)    slider.value = pageNum;
    if (pageNumEl) pageNumEl.textContent = pageNum;
    updatePageSurahName();
}

function updatePageSurahName() {
    const el = $('mqPageSurahName');
    if (!el) return;

    // Extract first surah name from page data
    if (state.pageData) {
        for (const line of state.pageData.lines) {
            if (line.type === 'surah-header' && line.text) {
                el.textContent = line.text;
                // Also update surah select
                if (line.surah && state.surahs.length > 0) {
                    const sel = $('surahSelect');
                    if (sel) sel.value = parseInt(line.surah);
                }
                return;
            }
            if (line.type === 'text' && line.words && line.words.length > 0) {
                const surahNum = parseInt(line.words[0].location.split(':')[0]);
                const surah = state.surahs.find(s => s.id === surahNum);
                if (surah) {
                    el.textContent = surah.name_simple || '';
                    const sel = $('surahSelect');
                    if (sel) sel.value = surahNum;
                }
                return;
            }
        }
    }
    el.textContent = '';
}

function updateVerseLabel(surah, verse) {
    const el = $('mqVerseLabel');
    if (!el) return;
    const surahNum = parseInt(surah);
    const surahObj = state.surahs.find(s => s.id === surahNum);
    const name = surahObj ? surahObj.name_simple : `Surah ${surah}`;
    el.textContent = `${name}: ${verse}`;
}

function updatePlayerUI(surah, verse) {
    const verseEl = $('mqPlayerVerse');
    const qariEl  = $('mqPlayerQari');
    if (verseEl) {
        const surahNum = parseInt(surah);
        const surahObj = state.surahs.find(s => s.id === surahNum);
        const name = surahObj ? surahObj.name_simple : `Surah ${surah}`;
        verseEl.textContent = `${name}: ${verse}`;
    }
    if (qariEl) qariEl.textContent = state.currentQari.name;
}

/* ══════════════════════════════════════════════════════════════════
   PANELS & OVERLAY
══════════════════════════════════════════════════════════════════ */
function closeAllPanels() {
    $('mqQariPanel')?.classList.remove('open');
    $('mqTransPanel')?.classList.remove('open');
    $('mqOverlay')?.classList.remove('open');
    $('btnTranslation')?.classList.remove('active');
}

/* ══════════════════════════════════════════════════════════════════
   SWIPE NAVIGATION
══════════════════════════════════════════════════════════════════ */
function setupSwipe() {
    let sx = 0, sy = 0, st = 0;
    const el = $('mqMain');
    if (!el) return;

    el.addEventListener('touchstart', e => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        st = Date.now();
    }, { passive: true });

    el.addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        const dt = Date.now() - st;
        // Horizontal swipe: min 60px, more horizontal than vertical, under 400ms
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 400) {
            navigate(dx < 0 ? 1 : -1);
        }
    }, { passive: true });
}

/* ══════════════════════════════════════════════════════════════════
   LOADING / ERROR / TOAST
══════════════════════════════════════════════════════════════════ */
function showLoading(show) {
    const el = $('mqLoading');
    if (el) el.style.display = show ? 'flex' : 'none';
}

function showError(msg) {
    const el = $('mqError');
    if (!el) return;
    if (msg) {
        el.textContent = msg;
        el.style.display = 'block';
        showLoading(false);
    } else {
        el.style.display = 'none';
        el.textContent = '';
    }
}

function toast(msg) {
    document.querySelectorAll('.mq-toast').forEach(t => t.remove());
    const d = document.createElement('div');
    d.className = 'mq-toast';
    d.setAttribute('role', 'status');
    d.setAttribute('aria-live', 'polite');
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(() => {
        d.style.opacity = '0';
        d.style.transition = 'opacity 0.3s';
        setTimeout(() => d.remove(), 300);
    }, 2200);
}

function closePage() {
    // Kembali ke halaman sebelumnya, fallback ke alquran.html jika tidak ada history
    if (document.referrer && document.referrer !== window.location.href) {
        history.back();
    } else {
        window.location.href = 'alquran.html';
    }
}

/* ══════════════════════════════════════════════════════════════════
   EXPORT TO WINDOW
   (required for inline onclick handlers in HTML)
══════════════════════════════════════════════════════════════════ */
window.closePage             = closePage;
window.onSurahSelectChange   = onSurahSelectChange;
window.onSliderInput         = onSliderInput;
window.onSliderChange        = onSliderChange;
window.toggleBookmarkCurrent = toggleBookmarkCurrent;
window.toggleTranslation     = toggleTranslation;
window.togglePlayCurrent     = togglePlayCurrent;
window.openTafsir            = openTafsir;
window.playerTogglePlay      = playerTogglePlay;
window.playerPrev            = playerPrev;
window.playerNext            = playerNext;
window.playerToggleRepeat    = playerToggleRepeat;
window.toggleQariPanel       = toggleQariPanel;
window.closeQariPanel        = closeQariPanel;
window.selectQari            = selectQari;
window.closeTransPanel       = closeTransPanel;
window.openTransPanel        = openTransPanel;
window.closePlayer           = closePlayer;
window.closeAllPanels        = closeAllPanels;
window.navigate              = navigate;

console.log('%c✅ page-image.js (QCF V2) ready', 'color:#1a6b3c;font-weight:bold;');
