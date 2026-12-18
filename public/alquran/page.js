// API Configuration
const API_CONFIG = {
    baseUrl: 'https://api.quran.com/api/v4',
    defaultParams: { language: 'id' }
};

function debug(info) {
    if (!window.DEBUG) return;
    console.log('[page.js]', info);
}

function toggleLoading(show) {
    const el = document.getElementById('loading');
    if (el) el.style.display = show ? 'block' : 'none';
}

function showError(message) {
    const el = document.getElementById('errorContainer');
    if (el) { el.textContent = message; el.style.display = 'block'; }
    toggleLoading(false);
}

async function fetchWithTimeout(url, timeout = 15000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, {
            signal: controller.signal,
            headers: { 'Accept': 'application/json' }
        });
        clearTimeout(id);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        clearTimeout(id);
        if (error.name === 'AbortError') throw new Error('Request timeout');
        throw error;
    }
}

// State
let currentPage = 1;
let currentJuz  = 1;
let currentHizb = 1;
let currentType = 'page';
let currentViewMode = 'list'; // 'list' | 'mushaf'
let lastVerseData = null;

const TOTAL_PAGES = 604;
const TOTAL_JUZS  = 30;
const TOTAL_HIZBS = 60;

let surahs   = [];
let pageData = [];
let juzData  = [];
let hizbData = [];

// Ambil semua surah
async function fetchAllChapters() {
    try {
        const data = await fetchWithTimeout(`${API_CONFIG.baseUrl}/chapters?language=${API_CONFIG.defaultParams.language}`);
        surahs = data.chapters.map(c => ({
            number: c.id,
            name: c.name_simple,
            nameArabic: c.name_arabic,
            translation: c.translated_name.name,
            location: c.revelation_place === 'makkah' ? 'Makkiyah' : 'Madaniyah',
            verses_count: c.verses_count
        }));
    } catch (e) {
        console.error('Error fetching chapters:', e);
    }
}

function buildPageData() {
    pageData = Array.from({ length: TOTAL_PAGES }, (_, i) => ({ page: i + 1 }));
}

async function fetchJuzData() {
    try {
        const data = await fetchWithTimeout(`${API_CONFIG.baseUrl}/juzs`);
        juzData = data.juzs.map(j => {
            const firstSurahId = Object.keys(j.verse_mapping)[0];
            const firstAyah = j.verse_mapping[firstSurahId].split('-')[0];
            const surahInfo = surahs.find(s => s.number === parseInt(firstSurahId));
            return {
                juz: j.juz_number,
                startSurah: surahInfo ? surahInfo.name : `Surah ${firstSurahId}`,
                startAyah: `${firstSurahId}:${firstAyah}`
            };
        });
    } catch (e) {
        juzData = Array.from({ length: TOTAL_JUZS }, (_, i) => ({ juz: i + 1, startSurah: '', startAyah: '' }));
    }
}

function buildHizbData() {
    hizbData = Array.from({ length: TOTAL_HIZBS }, (_, i) => ({ hizb: i + 1 }));
}

// ─── RENDER MODE LIST ────────────────────────────────────────────────────────
function renderListView(verses, container) {
    const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');

    container.innerHTML = verses.map(verse => {
        const vKey = verse.verse_key;
        const isBookmarked = bookmarks.some(b => b.verseKey === vKey);
        const chapterId = verse.chapter_id || parseInt(vKey.split(':')[0]);
        const translation = verse.words
            ? verse.words.map(w => w.translation?.text || '').filter(Boolean).join(' ')
            : '';
        const surahName = surahs.find(s => s.number === chapterId)?.name || '';

        return `
        <div class="verse-item mb-4" id="verse-${vKey.replace(':', '-')}"
             data-verse-key="${vKey}" data-chapter-id="${chapterId}">
            <div class="verse-header d-flex justify-content-between align-items-center mb-2">
                <div class="verse-number">${vKey}</div>
                <div class="verse-actions">
                    <button class="btn btn-sm btn-outline-success btn-play-verse"
                            data-verse-key="${vKey}"
                            onclick="playVerse(${chapterId}, ${verse.verse_number}, '${surahName}')"
                            title="Putar ayat">
                        <i class="fas fa-play"></i>
                    </button>
                    <button class="btn btn-sm ${isBookmarked ? 'btn-success' : 'btn-outline-success'} bookmark-verse"
                            onclick="toggleBookmark('${vKey}')"
                            title="${isBookmarked ? 'Hapus penanda' : 'Tambah penanda'}">
                        <i class="${isBookmarked ? 'fas' : 'far'} fa-bookmark"></i>
                    </button>
                </div>
            </div>
            <div class="verse-text arabic-text mb-2">${verse.text_uthmani}</div>
            ${translation ? `<div class="verse-translation">${translation}</div>` : ''}
        </div>`;
    }).join('');
}

// ─── RENDER MODE MUSHAF ───────────────────────────────────────────────────────
function renderMushafView(verses, container, pageNum) {
    if (!verses || verses.length === 0) return;

    const surahGroups = [];
    let currentGroup = null;
    verses.forEach(verse => {
        const chapterId = verse.chapter_id || parseInt(verse.verse_key.split(':')[0]);
        if (!currentGroup || currentGroup.chapterId !== chapterId) {
            currentGroup = { chapterId, verses: [] };
            surahGroups.push(currentGroup);
        }
        currentGroup.verses.push(verse);
    });

    let html = `<div class="mushaf-view">`;
    if (currentType === 'page') {
        html += `<div class="mushaf-page-number">— ${pageNum} —</div>`;
    }

    surahGroups.forEach(group => {
        const si = surahs.find(s => s.number === group.chapterId);
        const firstVerseNum = group.verses[0].verse_number;

        if (firstVerseNum === 1) {
            html += `
            <div class="mushaf-surah-header">
                <span class="surah-name-ar">${si ? si.nameArabic : ''}</span>
                <span class="surah-name-id">${si ? si.name : ''} &bull; ${si ? si.verses_count : ''} Ayat</span>
            </div>`;
            if (group.chapterId !== 9) {
                html += `<div class="mushaf-bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>`;
            }
        }

        html += `<div class="mushaf-text" data-surah="${group.chapterId}">`;
        group.verses.forEach(verse => {
            const vKey = verse.verse_key;
            const vNum = verse.verse_number;
            html += `<span class="aya-span" data-verse-key="${vKey}" onclick="onMushafAyaClick(${group.chapterId}, ${vNum}, '${si ? si.name : ''}')" style="cursor:pointer">${verse.text_uthmani}</span>`;
            html += `<span class="aya-number"
                          onclick="onMushafAyaClick(${group.chapterId}, ${vNum}, '${si ? si.name : ''}')"
                          title="Ayat ${vNum} — klik untuk putar">${vNum}</span>`;
        });
        html += `</div>`;
    });

    html += `
    <div class="mushaf-translation-panel" id="translationPanel">
        <div class="d-flex justify-content-between align-items-center mb-2">
            <strong class="text-success small">Terjemahan</strong>
            <button class="btn btn-sm btn-outline-secondary py-0" onclick="closeTranslation()">
                <i class="fas fa-times"></i>
            </button>
        </div>
        <div id="translationContent"></div>
    </div>`;

    html += `</div>`;
    container.innerHTML = html;
    container._versesData = verses;
}

function onMushafAyaClick(chapterId, verseNumber, surahName) {
    const container = document.getElementById('verseContainer');
    if (!container || !container._versesData) return;

    container.querySelectorAll('.aya-number.playing').forEach(el => el.classList.remove('playing'));
    container.querySelectorAll('.aya-span').forEach(el => el.classList.remove('aya-highlighted'));

    const vKey = `${chapterId}:${verseNumber}`;
    const ayaNumEl = container.querySelector(`.aya-number[title="Ayat ${verseNumber} — klik untuk putar"]`);
    if (ayaNumEl) ayaNumEl.classList.add('playing');
    const ayaSpan = container.querySelector(`.aya-span[data-verse-key="${vKey}"]`);
    if (ayaSpan) ayaSpan.classList.add('aya-highlighted');

    const verse = container._versesData.find(v => v.verse_key === vKey);
    if (verse) {
        const translation = verse.words
            ? verse.words.map(w => w.translation?.text || '').filter(Boolean).join(' ')
            : '';
        const panel = document.getElementById('translationPanel');
        const content = document.getElementById('translationContent');
        if (panel && content) {
            content.innerHTML = `<div class="trans-item">
                <span class="trans-key">${vKey}</span>
                ${translation || '<em class="text-muted">Terjemahan tidak tersedia</em>'}
            </div>`;
            panel.classList.add('visible');
        }
    }
    playVerse(chapterId, verseNumber, surahName);
}

function closeTranslation() {
    document.getElementById('translationPanel')?.classList.remove('visible');
}

// ─── LOAD CONTENT ─────────────────────────────────────────────────────────────
async function loadContent(type, number) {
    debug({ event: 'loadContent', type, number });
    toggleLoading(true);
    currentType = type;

    const max = type === 'page' ? TOTAL_PAGES : (type === 'juz' ? TOTAL_JUZS : TOTAL_HIZBS);
    number = Math.max(1, Math.min(number, max));

    if (type === 'page') currentPage = number;
    else if (type === 'juz') currentJuz = number;
    else currentHizb = number;

    const verseContainer = document.getElementById('verseContainer');
    const surahTitle     = document.getElementById('surahTitle');
    const surahInfo      = document.getElementById('surahInfo');
    const bismillah      = document.getElementById('bismillah');

    if (!verseContainer) { toggleLoading(false); return; }

    try {
        let url = '';
        if (type === 'page') {
            url = `${API_CONFIG.baseUrl}/verses/by_page/${number}?language=${API_CONFIG.defaultParams.language}&words=true&translations=33&fields=text_uthmani,verse_number,verse_key,chapter_id&per_page=50`;
        } else if (type === 'juz') {
            url = `${API_CONFIG.baseUrl}/verses/by_juz/${number}?language=${API_CONFIG.defaultParams.language}&words=true&translations=33&fields=text_uthmani,verse_number,verse_key,chapter_id&per_page=300`;
        } else {
            url = `${API_CONFIG.baseUrl}/verses/by_hizb/${number}?language=${API_CONFIG.defaultParams.language}&words=true&translations=33&fields=text_uthmani,verse_number,verse_key,chapter_id&per_page=300`;
        }

        const data = await fetchWithTimeout(url);

        if (!data.verses || data.verses.length === 0) {
            verseContainer.innerHTML = '<div class="alert alert-info">Tidak ada ayat ditemukan.</div>';
            if (surahTitle) surahTitle.textContent = '';
            if (bismillah) bismillah.style.display = 'none';
            toggleLoading(false);
            return;
        }

        lastVerseData = data.verses;

        const firstVerse = data.verses[0];
        const [firstSurahNum, firstAyahNum] = firstVerse.verse_key.split(':');
        const surahDetails = surahs.find(s => s.number === parseInt(firstSurahNum));
        const typeLabel = type === 'page' ? 'Halaman' : (type === 'juz' ? 'Juz' : 'Hizb');

        if (currentViewMode === 'list') {
            if (surahTitle) surahTitle.textContent = surahDetails ? `${typeLabel} ${number} — ${surahDetails.name}` : `${typeLabel} ${number}`;
            if (surahInfo) surahInfo.textContent = surahDetails ? `${surahDetails.nameArabic} | ${surahDetails.verses_count} Ayat | ${surahDetails.location}` : '';
            if (bismillah) {
                if (firstAyahNum === '1' && parseInt(firstSurahNum) !== 9) {
                    bismillah.style.display = 'block';
                    bismillah.innerHTML = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
                } else {
                    bismillah.style.display = 'none';
                }
            }
        } else {
            if (surahTitle) surahTitle.textContent = '';
            if (surahInfo) surahInfo.textContent = '';
            if (bismillah) bismillah.style.display = 'none';
        }

        document.title = surahDetails ? `${typeLabel} ${number} - ${surahDetails.name} - Mushaf-Qu` : `${typeLabel} ${number} - Mushaf-Qu`;

        if (currentViewMode === 'mushaf') {
            renderMushafView(data.verses, verseContainer, number);
        } else {
            renderListView(data.verses, verseContainer);
        }

        updateNavigation();
        populateSidebar();
        saveLastState(type, number);

        // Isi playlist audio dengan semua ayat halaman ini
        _fillPlaylist(data.verses);

    } catch (error) {
        console.error('Error loading content:', error);
        showError(`Gagal memuat ${type} ${number}: ${error.message}`);
    } finally {
        toggleLoading(false);
    }
}

// Switch view mode
function switchViewMode(mode) {
    if (mode === currentViewMode) return;
    currentViewMode = mode;

    document.querySelectorAll('.view-toggle button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (window.mushafSettings) {
        const s = window.mushafSettings.loadSettings();
        s.viewMode = mode;
        window.mushafSettings.saveSettings(s);
    }

    const verseContainer = document.getElementById('verseContainer');
    const surahTitle = document.getElementById('surahTitle');
    const surahInfo  = document.getElementById('surahInfo');
    const bismillah  = document.getElementById('bismillah');

    if (!lastVerseData || lastVerseData.length === 0) return;

    const firstVerse = lastVerseData[0];
    const [firstSurahNum, firstAyahNum] = firstVerse.verse_key.split(':');
    const surahDetails = surahs.find(s => s.number === parseInt(firstSurahNum));
    const typeLabel = currentType === 'page' ? 'Halaman' : (currentType === 'juz' ? 'Juz' : 'Hizb');
    const currentNum = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);

    if (mode === 'mushaf') {
        if (surahTitle) surahTitle.textContent = '';
        if (surahInfo) surahInfo.textContent = '';
        if (bismillah) bismillah.style.display = 'none';
        renderMushafView(lastVerseData, verseContainer, currentNum);
    } else {
        if (surahTitle) surahTitle.textContent = surahDetails ? `${typeLabel} ${currentNum} — ${surahDetails.name}` : `${typeLabel} ${currentNum}`;
        if (surahInfo) surahInfo.textContent = surahDetails ? `${surahDetails.nameArabic} | ${surahDetails.verses_count} Ayat | ${surahDetails.location}` : '';
        if (bismillah) {
            if (firstAyahNum === '1' && parseInt(firstSurahNum) !== 9) {
                bismillah.style.display = 'block';
                bismillah.innerHTML = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
            } else {
                bismillah.style.display = 'none';
            }
        }
        renderListView(lastVerseData, verseContainer);
    }
}

// Sidebar
function populateSidebar() {
    const listContainer = document.querySelector('.page-list');
    const listTitle = document.querySelector('.sidebar-list-title');
    if (!listContainer) return;

    const typeLabel = currentType === 'page' ? 'Halaman' : (currentType === 'juz' ? 'Juz' : 'Hizb');
    const total = currentType === 'page' ? TOTAL_PAGES : (currentType === 'juz' ? TOTAL_JUZS : TOTAL_HIZBS);
    const currentNum = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);

    if (listTitle) listTitle.textContent = `Daftar ${typeLabel}`;

    listContainer.innerHTML = '';
    for (let i = 1; i <= total; i++) {
        const a = document.createElement('a');
        a.href = '#';
        a.className = `text-white text-decoration-none mb-1 d-block px-2 py-1 rounded ${i === currentNum ? 'active' : ''}`;
        a.innerHTML = `<i class="fas fa-file-alt me-1"></i>${typeLabel} ${i}`;
        a.addEventListener('click', (e) => {
            e.preventDefault();
            loadContent(currentType, i);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        listContainer.appendChild(a);
    }

    const activeItem = listContainer.querySelector('.active');
    if (activeItem) setTimeout(() => activeItem.scrollIntoView({ block: 'nearest' }), 100);
}

function updateNavigation() {
    const currentNum = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);
    const max = currentType === 'page' ? TOTAL_PAGES : (currentType === 'juz' ? TOTAL_JUZS : TOTAL_HIZBS);
    const typeLabel = currentType === 'page' ? 'Halaman' : (currentType === 'juz' ? 'Juz' : 'Hizb');
    const labelText = `${typeLabel} ${currentNum} / ${max}`;

    // Update semua label & tombol (ada di header dan bawah)
    document.querySelectorAll('#navLabel, #navLabel2').forEach(el => { if (el) el.textContent = labelText; });
    document.querySelectorAll('.prev-page').forEach(btn => { btn.disabled = currentNum <= 1; });
    document.querySelectorAll('.next-page').forEach(btn => { btn.disabled = currentNum >= max; });

    // Update header title
    const headerTitle = document.getElementById('pageHeaderTitle');
    const headerSub   = document.getElementById('pageHeaderSub');
    if (headerTitle) headerTitle.textContent = `${typeLabel} ${currentNum}`;
    if (headerSub && lastVerseData?.length > 0) {
        const firstChId = lastVerseData[0].chapter_id || parseInt(lastVerseData[0].verse_key.split(':')[0]);
        const si = surahs.find(s => s.number === firstChId);
        if (si) headerSub.textContent = si.name;
    }
}

function saveLastState(type, number) {
    if (window.mushafSettings) {
        const settings = window.mushafSettings.loadSettings();
        settings.lastRead = { type, number, timestamp: new Date().toISOString() };
        window.mushafSettings.saveSettings(settings);
    }
}

// Isi playlist audio dari array verses
function _fillPlaylist(verses) {
    if (!window.audioPlayer || !verses?.length) return;
    window.audioPlayer.clearQueue();
    verses.forEach(v => {
        const chId = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
        const si = surahs.find(s => s.number === chId);
        window.audioPlayer.addToQueue({
            surahId: chId,
            verseNumber: v.verse_number,
            name: `${si ? si.name : 'Surah ' + chId} - Ayat ${v.verse_number}`
        });
    });
}

function toggleBookmark(verseKey) {
    const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
    const idx = bookmarks.findIndex(b => b.verseKey === verseKey);

    if (idx >= 0) { bookmarks.splice(idx, 1); showMessage('Penanda dihapus'); }
    else { bookmarks.push({ verseKey, timestamp: new Date().toISOString() }); showMessage('Penanda ditambahkan'); }

    localStorage.setItem('bookmarks', JSON.stringify(bookmarks));

    const safeId = verseKey.replace(':', '-');
    const btn = document.querySelector(`#verse-${safeId} .bookmark-verse`);
    if (btn) {
        const isNow = idx < 0;
        btn.className = `btn btn-sm ${isNow ? 'btn-success' : 'btn-outline-success'} bookmark-verse`;
        btn.querySelector('i').className = `${isNow ? 'fas' : 'far'} fa-bookmark`;
    }
}

function playVerse(surahId, verseNumber, surahName) {
    // Toggle pause jika ayat ini sedang diputar
    if (window.audioPlayer?.isPlaying) {
        const cur = window.audioPlayer.playlist[window.audioPlayer.currentTrack];
        if (cur && cur.surahId === parseInt(surahId) && cur.verseNumber === parseInt(verseNumber)) {
            window.audioPlayer.pause();
            return;
        }
    }
    if (window.audioPlayer) {
        window.audioPlayer.playVerse(surahId, verseNumber, `${surahName} - Ayat ${verseNumber}`)
            .catch(err => showError('Gagal memutar ayat: ' + err.message));
    } else {
        showError('Audio player tidak tersedia');
    }
}

function showMessage(message) {
    const div = document.createElement('div');
    div.className = 'alert alert-success position-fixed bottom-0 end-0 m-3';
    div.style.cssText = 'z-index:1060; min-width:200px;';
    div.textContent = message;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 3000);
}

// DOMContentLoaded
document.addEventListener('DOMContentLoaded', async () => {
    toggleLoading(true);

    const audioContainer = document.getElementById('audioPlayerContainer');
    if (audioContainer && window.createAudioControls) {
        window.createAudioControls(audioContainer);
    }

    if (window.mushafSettings) {
        window.mushafSettings.applySettings();
        const s = window.mushafSettings.loadSettings();
        currentViewMode = s.viewMode || 'list';
    }

    document.querySelectorAll('.view-toggle button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === currentViewMode);
    });

    // Highlight + update ikon tombol play per ayat
    document.addEventListener('audioPlayer:play', (e) => {
        const data = e.detail?.data;
        if (!data) return;

        document.querySelectorAll('.btn-play-verse').forEach(btn => {
            btn.innerHTML = '<i class="fas fa-play"></i>';
            btn.classList.remove('btn-success');
            btn.classList.add('btn-outline-success');
        });

        const vKey = `${data.surahId}:${data.verseNumber}`;
        const playBtn = document.querySelector(`.btn-play-verse[data-verse-key="${vKey}"]`);
        if (playBtn) {
            playBtn.innerHTML = '<i class="fas fa-pause"></i>';
            playBtn.classList.remove('btn-outline-success');
            playBtn.classList.add('btn-success');
        }

        document.querySelectorAll('.verse-highlighted, .aya-number.playing, .aya-span.aya-highlighted')
            .forEach(el => el.classList.remove('verse-highlighted', 'playing', 'aya-highlighted'));
        const safeId = vKey.replace(':', '-');
        const verseEl = document.getElementById(`verse-${safeId}`);
        if (verseEl) { verseEl.classList.add('verse-highlighted'); verseEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        document.querySelectorAll(`.aya-number[data-verse-key="${vKey}"]`).forEach(el => el.classList.add('playing'));
        const span = document.querySelector(`.aya-span[data-verse-key="${vKey}"]`);
        if (span) span.classList.add('aya-highlighted');
    });

    document.addEventListener('audioPlayer:pause', () => {
        document.querySelectorAll('.btn-play-verse').forEach(btn => {
            btn.innerHTML = '<i class="fas fa-play"></i>';
            btn.classList.remove('btn-success');
            btn.classList.add('btn-outline-success');
        });
    });

    document.addEventListener('audioPlayer:ended', () => {
        document.querySelectorAll('.btn-play-verse').forEach(btn => {
            btn.innerHTML = '<i class="fas fa-play"></i>';
            btn.classList.remove('btn-success');
            btn.classList.add('btn-outline-success');
        });
    });

    // Pindah halaman UI saat audio lanjut ke halaman berikutnya
    document.addEventListener('audioPlayer:nextPage', (e) => {
        const nextPage = e.detail?.page;
        if (nextPage) loadContent('page', nextPage);
    });

    await fetchAllChapters();

    const urlParams = new URLSearchParams(window.location.search);
    let type = 'page';
    let number = 1;

    if (urlParams.has('page')) {
        type = 'page'; number = parseInt(urlParams.get('page')) || 1;
        buildPageData();
    } else if (urlParams.has('juz')) {
        type = 'juz'; number = parseInt(urlParams.get('juz')) || 1;
        await fetchJuzData();
    } else if (urlParams.has('hizb')) {
        type = 'hizb'; number = parseInt(urlParams.get('hizb')) || 1;
        buildHizbData();
    } else {
        const settings = window.mushafSettings?.loadSettings();
        if (settings?.lastRead?.type) {
            type = settings.lastRead.type;
            number = settings.lastRead.number || 1;
        }
        if (type === 'page') buildPageData();
        else if (type === 'juz') await fetchJuzData();
        else buildHizbData();
    }

    await loadContent(type, number);

    // Bind semua tombol prev/next (ada di header dan bawah)
    document.querySelectorAll('.prev-page').forEach(btn => {
        btn.addEventListener('click', () => {
            const num = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);
            if (num > 1) { loadContent(currentType, num - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        });
    });

    document.querySelectorAll('.next-page').forEach(btn => {
        btn.addEventListener('click', () => {
            const num = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);
            const max = currentType === 'page' ? TOTAL_PAGES : (currentType === 'juz' ? TOTAL_JUZS : TOTAL_HIZBS);
            if (num < max) { loadContent(currentType, num + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        });
    });

    document.addEventListener('keydown', (e) => {
        if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
        const num = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);
        const max = currentType === 'page' ? TOTAL_PAGES : (currentType === 'juz' ? TOTAL_JUZS : TOTAL_HIZBS);
        if (e.key === 'ArrowLeft' && num < max) { loadContent(currentType, num + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        if (e.key === 'ArrowRight' && num > 1)  { loadContent(currentType, num - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });

    // Swipe touch
    let _sx = 0, _sy = 0, _st = 0;
    const swipeArea = document.getElementById('verseContainer');
    if (swipeArea) {
        swipeArea.addEventListener('touchstart', e => {
            _sx = e.touches[0].clientX; _sy = e.touches[0].clientY; _st = Date.now();
        }, { passive: true });
        swipeArea.addEventListener('touchend', e => {
            const dx = e.changedTouches[0].clientX - _sx;
            const dy = e.changedTouches[0].clientY - _sy;
            const dt = Date.now() - _st;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 400) {
                const num = currentType === 'page' ? currentPage : (currentType === 'juz' ? currentJuz : currentHizb);
                const max = currentType === 'page' ? TOTAL_PAGES : (currentType === 'juz' ? TOTAL_JUZS : TOTAL_HIZBS);
                if (dx < 0 && num < max) { loadContent(currentType, num + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
                if (dx > 0 && num > 1)   { loadContent(currentType, num - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
            }
        }, { passive: true });
    }

    toggleLoading(false);
});
