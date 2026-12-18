/* ═══════════════════════════════════════════════════════════
   PAGE-MUSHAF.JS — Mushaf Madinah Mobile (Quran.com style)
═══════════════════════════════════════════════════════════ */

console.log('%c═══════════════════════════════════════════════════════════', 'color: #8b7352; font-weight: bold;');
console.log('%c📖 Mushaf Madinah Mobile', 'color: #8b7352; font-size: 16px; font-weight: bold;');
console.log('%cLoading page-mushaf.js...', 'color: #8b7352;');
console.log('%c═══════════════════════════════════════════════════════════', 'color: #8b7352; font-weight: bold;');

// Global error handler
window.addEventListener('error', (e) => {
    console.error('Global error:', e.message, 'at', e.filename, 'line', e.lineno);
});

const API = 'https://api.quran.com/api/v4';
const LANG = 'id';
const TOTAL_PAGES = 604;

let state = {
    surahs: [],
    currentPage: 1,
    currentType: 'page',   // 'page' | 'juz' | 'hizb'
    currentNum: 1,
    viewMode: 'mushaf',    // 'mushaf' | 'list'
    verses: [],
    selectedVerse: null,
    showTranslation: false,
    bookmarks: JSON.parse(localStorage.getItem('mq_bookmarks') || '[]'),
    isPlaying: false,
};

/* ── Helpers ── */
function $(id) { return document.getElementById(id); }

function showLoading(v) {
    $('mqLoading').style.display = v ? 'flex' : 'none';
}

function showError(msg) {
    const el = $('mqError');
    el.textContent = msg;
    el.style.display = msg ? 'block' : 'none';
    showLoading(false);
}

async function apiFetch(url) {
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
}

/* ── Init ── */
document.addEventListener('DOMContentLoaded', async () => {
    console.log('DOMContentLoaded event fired');
    
    // Load settings
    if (window.mushafSettings) {
        console.log('mushafSettings available');
        const s = window.mushafSettings.loadSettings();
        state.viewMode = s.viewMode || 'mushaf';
    } else {
        console.warn('mushafSettings NOT available');
    }

    // Parse URL params
    const p = new URLSearchParams(location.search);
    if (p.has('page'))  { state.currentType = 'page';  state.currentNum = +p.get('page')  || 1; }
    else if (p.has('juz'))  { state.currentType = 'juz';   state.currentNum = +p.get('juz')   || 1; }
    else if (p.has('surah')){ state.currentType = 'surah'; state.currentNum = +p.get('surah') || 1; }
    else {
        const saved = window.mushafSettings?.loadSettings()?.lastRead;
        if (saved) { state.currentType = saved.type || 'page'; state.currentNum = saved.number || 1; }
    }

    showLoading(true);

    // Fetch surah list
    try {
        const d = await apiFetch(`${API}/chapters?language=${LANG}`);
        state.surahs = d.chapters;
        buildSurahSelect();
        console.log('Surah list loaded:', state.surahs.length, 'surahs');
    } catch(e) { 
        console.warn('Surah list error:', e); 
    }

    updateViewToggleIcon();
    await loadContent();

    // Slider
    const slider = $('mqPageSlider');
    slider.max = TOTAL_PAGES;
    slider.value = state.currentPage;

    // Swipe
    setupSwipe();

    // Keyboard
    document.addEventListener('keydown', e => {
        if (['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)) return;
        if (e.key === 'ArrowLeft')  navigate(1);
        if (e.key === 'ArrowRight') navigate(-1);
    });
    
    console.log('Initialization complete');
});

/* ── Surah select ── */
function buildSurahSelect() {
    const sel = $('surahSelect');
    sel.innerHTML = state.surahs.map(s =>
        `<option value="${s.id}">${s.id}. ${s.name_simple}</option>`
    ).join('');
    // Set ke surah pertama di halaman saat ini
    updateSurahSelectFromVerses();
}

function updateSurahSelectFromVerses() {
    if (!state.verses.length) return;
    const firstChId = state.verses[0].chapter_id || +state.verses[0].verse_key.split(':')[0];
    $('surahSelect').value = firstChId;
}

function onSurahSelectChange(surahId) {
    // Cari halaman pertama surah ini
    loadSurahPage(+surahId);
}

async function loadSurahPage(surahId) {
    showLoading(true);
    try {
        const d = await apiFetch(`${API}/chapters/${surahId}?language=${LANG}`);
        const firstPage = d.chapter?.pages?.[0] || 1;
        state.currentType = 'page';
        state.currentNum = firstPage;
        state.currentPage = firstPage;
        await loadContent();
    } catch(e) {
        showError('Gagal memuat surah: ' + e.message);
    }
}

/* ── Load content ── */
async function loadContent() {
    showLoading(true);
    showError('');

    const { currentType: type, currentNum: num } = state;
    let url = '';

    // Gunakan API Quran.com (v4) dengan word positioning
    if (type === 'page') {
        url = `${API}/verses/by_page/${num}?language=${LANG}&words=true&word_fields=text_uthmani,page_number,line_number,position&translations=33&fields=text_uthmani,verse_number,verse_key,chapter_id&per_page=50`;
    } else if (type === 'juz') {
        url = `${API}/verses/by_juz/${num}?language=${LANG}&words=true&word_fields=text_uthmani,page_number,line_number,position&translations=33&fields=text_uthmani,verse_number,verse_key,chapter_id&per_page=300`;
    } else if (type === 'surah') {
        url = `${API}/verses/by_chapter/${num}?language=${LANG}&words=true&word_fields=text_uthmani,page_number,line_number,position&translations=33&fields=text_uthmani,verse_number,verse_key,chapter_id&per_page=300`;
    }

    try {
        const d = await apiFetch(url);
        if (!d.verses?.length) { showError('Tidak ada ayat ditemukan.'); return; }

        state.verses = d.verses;
        if (type === 'page') state.currentPage = num;

        render();
        updateBottomBar();
        updateSurahSelectFromVerses();
        saveLastState();

        // Fill audio playlist
        if (window.audioPlayer) {
            window.audioPlayer.clearQueue?.();
            d.verses.forEach(v => {
                const chId = v.chapter_id || +v.verse_key.split(':')[0];
                const si = state.surahs.find(s => s.id === chId);
                window.audioPlayer.addToQueue?.({
                    surahId: chId,
                    verseNumber: v.verse_number,
                    name: `${si?.name_simple || 'Surah ' + chId} - Ayat ${v.verse_number}`
                });
            });
        }
    } catch(e) {
        showError('Gagal memuat: ' + e.message);
    } finally {
        showLoading(false);
    }
}

/* ── Render ── */
function render() {
    if (state.viewMode === 'mushaf') {
        $('mqMushafWrap').style.display = 'block';
        $('mqListWrap').style.display = 'none';
        renderMushaf();
    } else {
        $('mqMushafWrap').style.display = 'none';
        $('mqListWrap').style.display = 'block';
        renderList();
    }
}

function renderMushaf() {
    const verses = state.verses;
    if (!verses.length) return;

    // Group by surah
    const groups = [];
    let cur = null;
    verses.forEach(v => {
        const chId = v.chapter_id || +v.verse_key.split(':')[0];
        if (!cur || cur.chId !== chId) { cur = { chId, verses: [] }; groups.push(cur); }
        cur.verses.push(v);
    });

    // Header page
    const firstChId = groups[0].chId;
    const si0 = state.surahs.find(s => s.id === firstChId);

    $('mqPageHeader').innerHTML = `
        <span class="ph-surah">${si0?.name_simple || ''}</span>
        <span class="ph-center"></span>
        <span class="ph-juz">${si0?.name_arabic || ''}</span>
    `;

    $('mqPageFooter').innerHTML = `— ${state.currentNum} —`;

    // Body — group words by line untuk layout authentic
    let html = '';
    groups.forEach(g => {
        const si = state.surahs.find(s => s.id === g.chId);
        const firstV = g.verses[0];

        // Header surah (hanya untuk ayat 1)
        if (firstV.verse_number === 1) {
            html += `<div class="mq-surah-header">
                <span class="sh-ar">سُورَةُ ${si?.name_arabic || ''}</span>
            </div>`;
        }

        // Render per ayat (center-aligned, bukan per line)
        // Karena API publik tidak return line_number, kita render per ayat
        g.verses.forEach(v => {
            const vKey = v.verse_key;
            const isActive = state.selectedVerse === vKey;
            
            // Render teks ayat dari words
            const ayatText = v.words?.map(w => w.text_uthmani || w.text).join(' ') || v.text_uthmani;
            
            html += `<span class="mq-aya${isActive ? ' mq-aya-active' : ''}" data-vkey="${vKey}" onclick="onAyaClick('${vKey}')">${ayatText}</span>`;
            html += ` <span class="mq-aya-num${state.isPlaying && state.selectedVerse === vKey ? ' mq-playing' : ''}" data-vkey="${vKey}" onclick="onAyaClick('${vKey}')">${v.verse_number}</span> `;
        });
    });

    $('mqMushafBody').innerHTML = html;
}

function renderList() {
    const verses = state.verses;
    let html = '';

    verses.forEach(v => {
        const vKey = v.verse_key;
        const chId = v.chapter_id || +vKey.split(':')[0];
        const si = state.surahs.find(s => s.id === chId);
        const trans = v.words?.map(w => w.translation?.text || '').filter(Boolean).join(' ') || '';
        const isBookmarked = state.bookmarks.some(b => b.vKey === vKey);
        const isPlaying = state.isPlaying && state.selectedVerse === vKey;

        html += `
        <div class="mq-verse-card${isPlaying ? ' mq-vc-playing' : ''}" id="vc-${vKey.replace(':','-')}">
            <div class="mq-vc-top">
                <div class="mq-vc-num">${v.verse_number}</div>
                <div class="mq-vc-key">${vKey}</div>
                <div class="mq-vc-actions">
                    <button class="mq-vc-btn${isBookmarked ? ' on' : ''}" onclick="toggleBookmarkVerse('${vKey}')" title="Bookmark">
                        <i class="${isBookmarked ? 'fas' : 'far'} fa-bookmark"></i>
                    </button>
                    <button class="mq-vc-btn${isPlaying ? ' on' : ''}" onclick="playVerse('${vKey}')" title="Putar">
                        <i class="fas fa-${isPlaying ? 'pause' : 'play'}"></i>
                    </button>
                </div>
            </div>
            <div class="mq-vc-arabic">${v.text_uthmani}</div>
            ${trans ? `<div class="mq-vc-trans">${trans}</div>` : ''}
        </div>`;
    });

    $('mqListBody').innerHTML = html;
}

/* ── Ayat click (mushaf mode) ── */
function onAyaClick(vKey) {
    state.selectedVerse = vKey;
    updateVerseLabel(vKey);
    updateBookmarkBtn(vKey);

    // Highlight ayat yang diklik
    document.querySelectorAll('.mq-aya').forEach(el =>
        el.classList.toggle('mq-aya-active', el.dataset.vkey === vKey));
    document.querySelectorAll('.mq-aya-num').forEach(el =>
        el.classList.toggle('mq-playing', el.dataset.vkey === vKey));

    // Langsung putar + buka player bar
    playVerse(vKey);
}

function updateVerseLabel(vKey) {
    if (!vKey) return;
    const [chId, vNum] = vKey.split(':');
    const si = state.surahs.find(s => s.id === +chId);
    $('mqVerseLabel').textContent = `${si?.name_simple || 'Surah ' + chId}: ${vNum}`;
}

/* ── Bottom bar ── */
function updateBottomBar() {
    const num = state.currentNum;
    $('mqPageNum').textContent = num;
    $('mqPageSlider').value = num;

    if (state.verses.length) {
        const firstChId = state.verses[0].chapter_id || +state.verses[0].verse_key.split(':')[0];
        const si = state.surahs.find(s => s.id === firstChId);
        $('mqPageSurahName').textContent = si?.name_arabic || '';
    }
}

/* ── Slider ── */
function onSliderInput(val) {
    $('mqPageNum').textContent = val;
}

function onSliderChange(val) {
    state.currentType = 'page';
    state.currentNum = +val;
    loadContent();
}

/* ── Navigate ── */
function navigate(delta) {
    const max = state.currentType === 'page' ? TOTAL_PAGES : (state.currentType === 'juz' ? 30 : 60);
    const next = state.currentNum + delta;
    if (next < 1 || next > max) return;
    state.currentNum = next;
    loadContent();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── View toggle ── */
function toggleViewMode() {
    state.viewMode = state.viewMode === 'mushaf' ? 'list' : 'mushaf';
    updateViewToggleIcon();
    render();
    if (window.mushafSettings) {
        const s = window.mushafSettings.loadSettings();
        s.viewMode = state.viewMode;
        window.mushafSettings.saveSettings(s);
    }
}

function updateViewToggleIcon() {
    const btn = $('btnViewToggle');
    if (!btn) return;
    btn.innerHTML = state.viewMode === 'mushaf'
        ? '<i class="fas fa-list"></i>'
        : '<i class="fas fa-book-open"></i>';
    btn.title = state.viewMode === 'mushaf' ? 'Mode Per Ayat' : 'Mode Mushaf';
}

/* ── Bookmark ── */
function toggleBookmarkCurrent() {
    const vKey = state.selectedVerse || state.verses[0]?.verse_key;
    if (vKey) toggleBookmarkVerse(vKey);
}

function toggleBookmarkVerse(vKey) {
    const idx = state.bookmarks.findIndex(b => b.vKey === vKey);
    if (idx >= 0) { state.bookmarks.splice(idx, 1); toast('Bookmark dihapus'); }
    else { state.bookmarks.push({ vKey, ts: Date.now() }); toast('Bookmark ditambahkan'); }
    localStorage.setItem('mq_bookmarks', JSON.stringify(state.bookmarks));
    updateBookmarkBtn(vKey);
}

function updateBookmarkBtn(vKey) {
    const isOn = state.bookmarks.some(b => b.vKey === vKey);
    const btn = $('btnBookmark');
    if (btn) {
        btn.classList.toggle('active', isOn);
        btn.querySelector('i').className = isOn ? 'fas fa-bookmark' : 'far fa-bookmark';
    }
}

/* ── Translation panel ── */
function toggleTranslation() {
    const vKey = state.selectedVerse || state.verses[0]?.verse_key;
    if (vKey) showTranslationForVerse(vKey);
    else openTransPanel();
}

function showTranslationForVerse(vKey) {
    const verse = state.verses.find(v => v.verse_key === vKey);
    if (!verse) return;

    const trans = verse.words?.map(w => w.translation?.text || '').filter(Boolean).join(' ') || 'Terjemahan tidak tersedia';
    const [chId, vNum] = vKey.split(':');
    const si = state.surahs.find(s => s.id === +chId);

    $('mqTransTitle').textContent = `${si?.name_simple || 'Surah ' + chId}: ${vNum}`;
    $('mqTransContent').innerHTML = `
        <div class="mq-trans-item">
            <span class="mq-trans-key">${vKey}</span>
            <span class="mq-trans-ar">${verse.text_uthmani}</span>
            <span class="mq-trans-text">${trans}</span>
        </div>`;
    openTransPanel();
}

function openTransPanel() {
    $('mqTransPanel').classList.add('open');
    $('mqOverlay').classList.add('open');
    $('btnTranslation')?.classList.add('active');
}

function closeTransPanel() {
    console.log('closeTransPanel called');
    const panel = $('mqTransPanel');
    const overlay = $('mqOverlay');
    const qariPanel = $('mqQariPanel');
    const btn = $('btnTranslation');
    
    if (panel) {
        panel.classList.remove('open');
        console.log('Translation panel closed');
    } else {
        console.warn('mqTransPanel element not found');
    }
    
    // Hanya tutup overlay jika panel qari juga sudah tertutup
    if (!qariPanel?.classList.contains('open')) {
        if (overlay) {
            overlay.classList.remove('open');
            console.log('Overlay closed');
        }
    } else {
        console.log('Overlay kept open (qari panel still open)');
    }
    
    if (btn) {
        btn.classList.remove('active');
    }
}

function closeAllPanels() {
    console.log('closeAllPanels called');
    closeTransPanel();
    closeQariPanel();
}

/* ── Play ── */
function togglePlayCurrent() {
    const vKey = state.selectedVerse || state.verses[0]?.verse_key;
    if (!vKey) return;
    if (state.isPlaying && state.selectedVerse === vKey) {
        playerTogglePlay();
    } else {
        playVerse(vKey);
    }
}

function playVerse(vKey) {
    console.log('playVerse called with vKey:', vKey);
    const [chId, vNum] = vKey.split(':');
    const si = state.surahs.find(s => s.id === +chId);
    state.selectedVerse = vKey;
    updateVerseLabel(vKey);
    openPlayer(vKey);

    if (window.audioPlayer) {
        console.log('Calling audioPlayer.playVerse...');
        window.audioPlayer.playVerse(+chId, +vNum, `${si?.name_simple || 'Surah ' + chId} - Ayat ${vNum}`)
            .catch(e => console.warn('Audio error:', e));
    } else {
        console.warn('window.audioPlayer is not defined.');
    }
}

/* ── Player bar ── */
function openPlayer(vKey) {
    const playerBar = $('mqPlayerBar');
    if (playerBar) {
        playerBar.classList.add('open');
        document.body.classList.add('player-open');
    } else {
        console.warn('mqPlayerBar element not found in openPlayer');
    }
}

function closePlayer() {
    $('mqPlayerBar')?.classList.remove('open');
    document.body.classList.remove('player-open');
    if (window.audioPlayer?.isPlaying) window.audioPlayer.pause();
    state.isPlaying = false;
    $('btnPlay').querySelector('i').className = 'fas fa-play-circle';
}

function updatePlayerBar(vKey) {
    if (!vKey) return;
    const [chId, vNum] = vKey.split(':');
    const si = state.surahs.find(s => s.id === +chId);
    const verseEl = $('mqPlayerVerse');
    const qariEl  = $('mqPlayerQari');
    if (verseEl) verseEl.textContent = `${si?.name_simple || 'Surah ' + chId}: ${vNum}`;
    if (qariEl && window.audioPlayer?.currentQari?.name) {
        qariEl.textContent = window.audioPlayer.currentQari.name;
    }
}

function playerTogglePlay() {
    if (!window.audioPlayer) return;
    if (window.audioPlayer.isPlaying) window.audioPlayer.pause();
    else window.audioPlayer.resume();
}

function playerPrev() { window.audioPlayer?.previous?.(); }
function playerNext() { window.audioPlayer?.next?.(); }

function playerToggleRepeat() {
    const btn = $('mqBtnRepeat');
    if (!btn) return;
    const isOn = btn.classList.toggle('on');
    window.audioPlayer?.setRepeatMode?.(isOn ? 'single' : 'none', 1);
}

/* ── Qari panel ── */
const QARIS = [
    { id: '7', name: 'Misyari Rasyid Al-Afasi' },
    { id: '1', name: 'Abdul Basit Abdus Samad' },
    { id: '2', name: 'Abdul Rahman Al-Sudais' },
    { id: '3', name: 'Abu Bakr Al-Shatri' },
    { id: '4', name: 'Hani Ar-Rifai' },
    { id: '5', name: 'Mahmoud Khalil Al-Husary' },
    { id: '6', name: 'Mohamed Siddiq Al-Minshawi' },
];

function toggleQariPanel() {
    const panel = $('mqQariPanel');
    if (!panel) {
        console.warn('mqQariPanel element not found in toggleQariPanel');
        return;
    }
    if (panel.classList.contains('open')) {
        closeQariPanel();
        return;
    }
    buildQariList();
    panel.classList.add('open');
    $('mqOverlay').classList.add('open');
}

function closeQariPanel() {
    console.log('closeQariPanel called');
    const panel = $('mqQariPanel');
    const overlay = $('mqOverlay');
    const transPanel = $('mqTransPanel');
    
    if (panel) {
        panel.classList.remove('open');
        console.log('Panel qari closed');
    } else {
        console.warn('mqQariPanel element not found in closeQariPanel');
    }
    
    // Hanya tutup overlay jika panel translation juga sudah tertutup
    if (!transPanel?.classList.contains('open')) {
        if (overlay) {
            overlay.classList.remove('open');
            console.log('Overlay closed');
        }
    } else {
        console.log('Overlay kept open (translation panel still open)');
    }
}

function buildQariList() {
    const list = $('mqQariList');
    if (!list) return;
    const currentId = window.audioPlayer?.currentQari?.id || '7';
    list.innerHTML = QARIS.map(q => `
        <div class="mq-qari-item${q.id === currentId ? ' active' : ''}" onclick="selectQari('${q.id}', '${q.name}')">
            <div class="mq-qari-avatar"><i class="fas fa-user"></i></div>
            <span>${q.name}</span>
        </div>
    `).join('');
}

function selectQari(id, name) {
    window.audioPlayer?.setQari?.(id);
    const qariEl = $('mqPlayerQari');
    if (qariEl) qariEl.textContent = name;
    closeQariPanel();
    // Putar ulang ayat yang sedang dipilih dengan qari baru
    if (state.selectedVerse) playVerse(state.selectedVerse);
}

/* ── Tafsir ── */
function openTafsir() {
    const vKey = state.selectedVerse || state.verses[0]?.verse_key;
    if (!vKey) return;
    const [chId, vNum] = vKey.split(':');
    window.open(`https://quran.com/${chId}/${vNum}`, '_blank');
}

/* ── Close page ── */
function closePage() { 
    console.log('closePage called');
    history.back(); 
}

/* ── Save state ── */
function saveLastState() {
    if (window.mushafSettings) {
        const s = window.mushafSettings.loadSettings();
        s.lastRead = { type: state.currentType, number: state.currentNum, ts: Date.now() };
        window.mushafSettings.saveSettings(s);
    }
}

/* ── Export functions to window for onclick handlers ── */
window.closePage = closePage;
window.closeQariPanel = closeQariPanel;
window.closeTransPanel = closeTransPanel;
window.closeAllPanels = closeAllPanels;
window.onSurahSelectChange = onSurahSelectChange;
window.toggleViewMode = toggleViewMode;
window.onSliderInput = onSliderInput;
window.onSliderChange = onSliderChange;
window.toggleBookmarkCurrent = toggleBookmarkCurrent;
window.toggleBookmarkVerse = toggleBookmarkVerse;
window.toggleTranslation = toggleTranslation;
window.togglePlayCurrent = togglePlayCurrent;
window.playVerse = playVerse;
window.openTafsir = openTafsir;
window.onAyaClick = onAyaClick;
window.playerTogglePlay = playerTogglePlay;
window.playerPrev = playerPrev;
window.playerNext = playerNext;
window.playerToggleRepeat = playerToggleRepeat;
window.toggleQariPanel = toggleQariPanel;
window.selectQari = selectQari;
window.closePlayer = closePlayer;

/* ── Swipe ── */
function setupSwipe() {
    let sx = 0, sy = 0, st = 0;
    const el = $('mqMain');
    el.addEventListener('touchstart', e => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        st = Date.now();
    }, { passive: true });
    el.addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        const dt = Date.now() - st;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 400) {
            navigate(dx < 0 ? 1 : -1);
        }
    }, { passive: true });
}

/* ── Toast ── */
function toast(msg) {
    const d = document.createElement('div');
    d.style.cssText = `
        position:fixed; bottom:120px; left:50%; transform:translateX(-50%);
        background:rgba(0,0,0,0.75); color:#fff; padding:8px 18px;
        border-radius:20px; font-size:0.82rem; z-index:999;
        animation: fadeIn 0.2s ease;
    `;
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 2500);
}

/* ── Audio events ── */
document.addEventListener('audioPlayer:play', e => {
    const data = e.detail?.data;
    if (!data) return;
    const vKey = `${data.surahId}:${data.verseNumber}`;
    state.selectedVerse = vKey;
    state.isPlaying = true;
    updateVerseLabel(vKey);
    updateBookmarkBtn(vKey);
    updatePlayerBar(vKey);

    // Update ikon tombol play di player bar
    const playIcon = $('mqBtnPlay')?.querySelector('i');
    if (playIcon) playIcon.className = 'fas fa-pause';

    // Update ikon tombol play di bottom bar
    const btnPlay = $('btnPlay');
    if (btnPlay) btnPlay.querySelector('i').className = 'fas fa-pause-circle';

    // Buka player bar jika belum terbuka
    openPlayer(vKey);

    // Highlight ayat
    document.querySelectorAll('.mq-aya').forEach(el =>
        el.classList.toggle('mq-aya-active', el.dataset.vkey === vKey));
    document.querySelectorAll('.mq-aya-num').forEach(el =>
        el.classList.toggle('mq-playing', el.dataset.vkey === vKey));

    // Scroll ke ayat di list mode
    const card = document.getElementById(`vc-${vKey.replace(':','-')}`);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

document.addEventListener('audioPlayer:pause', () => {
    state.isPlaying = false;
    const playIcon = $('mqBtnPlay')?.querySelector('i');
    if (playIcon) playIcon.className = 'fas fa-play';
    const btnPlay = $('btnPlay');
    if (btnPlay) btnPlay.querySelector('i').className = 'fas fa-play-circle';
});

document.addEventListener('audioPlayer:ended', () => {
    state.isPlaying = false;
    const playIcon = $('mqBtnPlay')?.querySelector('i');
    if (playIcon) playIcon.className = 'fas fa-play';
    const btnPlay = $('btnPlay');
    if (btnPlay) btnPlay.querySelector('i').className = 'fas fa-play-circle';
});

// Update progress bar
document.addEventListener('audioPlayer:progress', e => {
    const pct = e.detail?.percent || 0;
    const fill = $('mqProgressFill');
    if (fill) fill.style.width = pct + '%';
});

console.log('page-mushaf.js: All functions exported to window');
console.log('closePage available:', typeof window.closePage);
console.log('closeQariPanel available:', typeof window.closeQariPanel);

// Visual separator for easier debugging
console.log('%c═══════════════════════════════════════════════════════════', 'color: #1a6b3c; font-weight: bold;');
console.log('%c✅ Mushaf Page Ready', 'color: #1a6b3c; font-size: 14px; font-weight: bold;');
console.log('%c═══════════════════════════════════════════════════════════', 'color: #1a6b3c; font-weight: bold;');
