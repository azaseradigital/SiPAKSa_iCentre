// API Configuration
const API_CONFIG = {
    baseUrl: 'https://api.quran.com/api/v4',
    defaultParams: { language: 'id' }
};

// ─── STATE ────────────────────────────────────────────────────────────────────
let surahViewMode     = 'list'; // 'list' | 'mushaf'
let currentMushafPage = 1;
let surahStartPage    = 1;
let surahEndPage      = 1;
let currentSurahId    = null;
let surahInfo         = null;   // data chapter dari API
let allVerses         = [];     // semua ayat surat (untuk mode list per halaman)

// ─── UTILS ────────────────────────────────────────────────────────────────────
function toggleLoading(show) {
    const el = document.getElementById('loading');
    if (el) el.style.display = show ? 'block' : 'none';
}

function showError(message) {
    const el = document.getElementById('errorContainer');
    if (el) { el.textContent = message; el.style.display = 'block'; }
    toggleLoading(false);
}

function showMessage(message) {
    // Hapus toast sebelumnya
    document.querySelectorAll('.surah-toast').forEach(t => t.remove());
    const div = document.createElement('div');
    div.className = 'alert alert-success position-fixed bottom-0 end-0 m-3 surah-toast';
    div.style.cssText = 'z-index:1060; min-width:200px;';
    div.textContent = message;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 2500);
}

async function fetchWithTimeout(url, timeout = 15000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'Accept': 'application/json' }
        });
        clearTimeout(id);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } catch (err) {
        clearTimeout(id);
        if (err.name === 'AbortError') throw new Error('Request timeout');
        throw err;
    }
}

// ─── LOAD SURAT (inisialisasi) ────────────────────────────────────────────────
async function loadSurahDetails() {
    toggleLoading(true);
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const surahId = urlParams.get('id');
        if (!surahId || isNaN(parseInt(surahId))) throw new Error('ID Surat tidak valid');
        const id = parseInt(surahId);
        if (id < 1 || id > 114) throw new Error('Nomor surat harus antara 1-114');
        currentSurahId = id;

        // Fetch info surat + semua ayat paralel
        const [surahData, versesData] = await Promise.all([
            fetchWithTimeout(`${API_CONFIG.baseUrl}/chapters/${id}?language=${API_CONFIG.defaultParams.language}`),
            fetchWithTimeout(
                `${API_CONFIG.baseUrl}/verses/by_chapter/${id}` +
                `?language=${API_CONFIG.defaultParams.language}` +
                `&words=true&translations=33` +
                `&fields=text_uthmani,verse_number,verse_key,page_number` +
                `&per_page=300`
            )
        ]);

        // Metadata opsional
        let metadataData = null;
        try {
            metadataData = await fetchWithTimeout(
                `${API_CONFIG.baseUrl}/chapters/${id}/info?language=${API_CONFIG.defaultParams.language}`
            );
        } catch (e) { /* non-critical */ }

        surahInfo  = surahData.chapter;
        allVerses  = versesData.verses;

        // Tentukan range halaman mushaf dari field page_number tiap ayat
        if (allVerses.length > 0) {
            surahStartPage    = allVerses[0].page_number || 1;
            surahEndPage      = allVerses[allVerses.length - 1].page_number || surahStartPage;
            currentMushafPage = surahStartPage;
        }

        displaySurahHeader(surahInfo, metadataData?.chapter_info);
        await loadPage(currentMushafPage, true);   // scroll ke atas saat pertama load
        toggleLoading(false);

    } catch (error) {
        console.error('Error:', error);
        showError(`Terjadi kesalahan: ${error.message}`);
    }
}

// ─── LOAD HALAMAN (dipakai kedua mode) ───────────────────────────────────────
async function loadPage(pageNum, scrollToTop = false) {
    toggleLoading(true);
    currentMushafPage = Math.max(surahStartPage, Math.min(pageNum, surahEndPage));

    try {
        const data = await fetchWithTimeout(
            `${API_CONFIG.baseUrl}/verses/by_page/${currentMushafPage}` +
            `?language=${API_CONFIG.defaultParams.language}` +
            `&words=true&translations=33` +
            `&fields=text_uthmani,verse_number,verse_key,chapter_id,page_number` +
            `&per_page=50`
        );

        if (!data.verses || data.verses.length === 0) {
            showError('Tidak ada ayat pada halaman ini.');
            toggleLoading(false);
            return;
        }

        updatePageHeader();

        if (surahViewMode === 'mushaf') {
            renderMushafView(data.verses, currentMushafPage);
        } else {
            renderListView(data.verses, currentMushafPage);
        }

        _fillPlaylist(data.verses);

        // Scroll ke atas hanya saat navigasi halaman (bukan re-render)
        if (scrollToTop) window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
        console.error('Error loading page:', error);
        showError(`Gagal memuat halaman ${currentMushafPage}: ${error.message}`);
    } finally {
        toggleLoading(false);
    }
}

// Isi playlist audio dari array verses
function _fillPlaylist(verses) {
    if (!window.audioPlayer || !verses?.length) return;
    
    // Bandingkan apakah playlist sudah sama, jika ya jangan clear (mencegah audio stop saat navigasi)
    const currentPlaylist = window.audioPlayer.playlist;
    if (currentPlaylist.length === verses.length) {
        const isSame = verses.every((v, i) => {
            const chId = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
            return currentPlaylist[i].surahId === chId && currentPlaylist[i].verseNumber === v.verse_number;
        });
        if (isSame) return;
    }

    window.audioPlayer.clearQueue();
    verses.forEach(v => {
        const chId = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
        const si = surahInfo && surahInfo.id === chId ? surahInfo : null;
        window.audioPlayer.addToQueue({
            surahId: chId,
            verseNumber: v.verse_number,
            name: `${si ? si.name_simple : 'Surah ' + chId} - Ayat ${v.verse_number}`
        });
    });
}

// ─── NAVIGASI HALAMAN ─────────────────────────────────────────────────────────
function navigatePage(delta) {
    const next = currentMushafPage + delta;
    if (next < 1 || next > 604) return;
    // Bypass batasan surahStartPage/surahEndPage agar bisa navigasi bebas
    currentMushafPage = next;
    loadPageFree(next);
}

// loadPage tanpa batasan surah (untuk navigasi tombol prev/next)
async function loadPageFree(pageNum, scrollToTop = true) {
    toggleLoading(true);
    currentMushafPage = Math.max(1, Math.min(pageNum, 604));

    try {
        const data = await fetchWithTimeout(
            `${API_CONFIG.baseUrl}/verses/by_page/${currentMushafPage}` +
            `?language=${API_CONFIG.defaultParams.language}` +
            `&words=true&translations=33` +
            `&fields=text_uthmani,verse_number,verse_key,chapter_id,page_number` +
            `&per_page=50`
        );

        if (!data.verses || data.verses.length === 0) {
            showError('Tidak ada ayat pada halaman ini.');
            toggleLoading(false);
            return;
        }

        updatePageHeader();

        if (surahViewMode === 'mushaf') {
            renderMushafView(data.verses, currentMushafPage);
        } else {
            renderListView(data.verses, currentMushafPage);
        }

        _fillPlaylist(data.verses);
        if (scrollToTop) window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
        console.error('Error loading page:', error);
        showError(`Gagal memuat halaman ${currentMushafPage}: ${error.message}`);
    } finally {
        toggleLoading(false);
    }
}

// ─── UPDATE HEADER HALAMAN ────────────────────────────────────────────────────
function updatePageHeader() {
    const label  = `Halaman ${currentMushafPage} / 604`;
    const label1 = document.getElementById('pageNavLabel');
    const label2 = document.getElementById('pageNavLabel2');
    if (label1) label1.textContent = label;
    if (label2) label2.textContent = label;

    document.querySelectorAll('.page-prev-btn').forEach(btn => {
        btn.disabled = currentMushafPage <= 1;
    });
    document.querySelectorAll('.page-next-btn').forEach(btn => {
        btn.disabled = currentMushafPage >= 604;
    });

    // Selalu tampilkan nav halaman
    const nav = document.getElementById('surahPageNav');
    if (nav) nav.style.display = 'flex';
}

// ─── RENDER MODE LIST (per ayat, per halaman) ─────────────────────────────────
function renderListView(verses, pageNum) {
    const container = document.getElementById('versesContainer');
    if (!container) return;

    const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');

    // Kelompokkan per surah (halaman bisa lintas surah)
    const groups = groupByChapter(verses);

    let html = '';
    groups.forEach(group => {
        const si = getSurahInfo(group.chapterId);
        const firstVNum = group.verses[0].verse_number;

        // Header surah baru jika ayat pertama = 1
        if (firstVNum === 1) {
            html += `
            <div class="surah-break-header text-center mb-4 pb-2 border-bottom border-success">
                <div class="arabic-text" style="font-size:2rem; color:var(--primary-color)">
                    ${si ? si.name_arabic : ''}
                </div>
                <div class="fw-semibold">${si ? si.name_simple : 'Surah ' + group.chapterId}</div>
                ${group.chapterId !== 9
                    ? `<div class="bismillah my-2">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>`
                    : ''}
            </div>`;
        }

        group.verses.forEach(verse => {
            const vKey = `${group.chapterId}:${verse.verse_number}`;
            const isBookmarked = bookmarks.some(b => b.verseKey === vKey);
            const translation = verse.words
                ? verse.words.map(w => w.translation?.text || '').filter(Boolean).join(' ')
                : '';
            const sName = si ? si.name_simple : ('Surah ' + group.chapterId);

            html += `
            <div class="verse-item mb-4" id="verse-${verse.verse_number}"
                 data-verse-number="${verse.verse_number}" data-surah-id="${group.chapterId}">
                <div class="verse-header d-flex justify-content-between align-items-center mb-2">
                    <div class="verse-number">${verse.verse_key}</div>
                    <div class="verse-actions">
                        <button class="btn btn-sm btn-outline-success btn-play-verse"
                                data-verse-key="${vKey}"
                                onclick="playVerse(${group.chapterId}, ${verse.verse_number})"
                                title="Putar ayat">
                            <i class="fas fa-play"></i>
                        </button>
                        <button class="btn btn-sm ${isBookmarked ? 'btn-success' : 'btn-outline-success'} bookmark-verse"
                                onclick="toggleBookmark(${group.chapterId}, ${verse.verse_number})"
                                title="${isBookmarked ? 'Hapus penanda' : 'Tambah penanda'}">
                            <i class="${isBookmarked ? 'fas' : 'far'} fa-bookmark"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-secondary"
                                onclick="shareVerse(${group.chapterId}, ${verse.verse_number})"
                                title="Bagikan">
                            <i class="fas fa-share-alt"></i>
                        </button>
                    </div>
                </div>
                <div class="verse-text arabic-text mb-2">${verse.text_uthmani}</div>
                ${translation ? `<div class="verse-translation">${translation}</div>` : ''}
            </div>`;
        });
    });

    container.innerHTML = html;
    container._versesData = verses;

    // Dispatch event agar Quick Settings ter-apply
    document.dispatchEvent(new CustomEvent('surahRendered'));
}

// ─── RENDER MODE MUSHAF ───────────────────────────────────────────────────────
function renderMushafView(verses, pageNum) {
    const container = document.getElementById('versesContainer');
    if (!container) return;

    // Cek apakah mode QCF aktif
    const mushafFont = localStorage.getItem('qs_mushafFont') || 'uthmanic';
    if (mushafFont === 'qcf') {
        renderMushafQcf(pageNum, verses);
        return;
    }

    const groups = groupByChapter(verses);
    const fontFamily = mushafFont === 'amiri'
        ? "'Amiri', 'Traditional Arabic', serif"
        : "'UthmanicHafs', 'Traditional Arabic', serif";
    const justify = localStorage.getItem('qs_justify') !== 'false';

    let html = `<div class="mushaf-view">`;
    html += `<div class="mushaf-page-number">— ${pageNum} —</div>`;

    groups.forEach(group => {
        const si = getSurahInfo(group.chapterId);
        const firstVNum = group.verses[0].verse_number;

        if (firstVNum === 1) {
            html += `
            <div class="mushaf-surah-header">
                <span class="surah-name-ar">${si ? si.name_arabic : ''}</span>
                <span class="surah-name-id">
                    ${si ? si.name_simple : 'Surah ' + group.chapterId}
                    &bull; ${si ? si.verses_count : ''} Ayat
                </span>
            </div>`;
            if (group.chapterId !== 9) {
                html += `<div class="mushaf-bismillah" style="font-family:${fontFamily}">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>`;
            }
        }

        html += `<div class="mushaf-text" data-surah="${group.chapterId}"
                      style="font-family:${fontFamily}; text-align:${justify ? 'justify' : 'right'}">`;
        group.verses.forEach(verse => {
            const vKey = verse.verse_key;
            html += `<span class="aya-span" data-verse-key="${vKey}" onclick="onMushafAyaClick(${group.chapterId}, ${verse.verse_number})" style="cursor:pointer">${verse.text_uthmani}</span>`;
            html += `<span class="aya-number"
                          data-verse-key="${vKey}"
                          onclick="onMushafAyaClick(${group.chapterId}, ${verse.verse_number})"
                          title="Ayat ${verse.verse_number}">${verse.verse_number}</span>`;
        });
        html += `</div>`;
    });

    // Panel terjemahan
    html += `
    <div class="mushaf-translation-panel" id="translationPanel">
        <div class="d-flex justify-content-between align-items-center mb-2">
            <strong class="text-success small">Terjemahan</strong>
            <button class="btn btn-sm btn-outline-secondary py-0" onclick="closeMushafTranslation()">
                <i class="fas fa-times"></i>
            </button>
        </div>
        <div id="translationContent"></div>
    </div>`;

    html += `</div>`;
    container.innerHTML = html;
    container._versesData = verses;

    // Dispatch event agar Quick Settings ter-apply
    document.dispatchEvent(new CustomEvent('surahRendered'));
}

// ─── QCF V2 INLINE RENDERER ──────────────────────────────────────────────────
const QCF_LAYOUT_CDN = 'https://raw.githubusercontent.com/zonetecde/mushaf-layout/refs/heads/main/mushaf';
const QCF_FONT_CDN   = 'https://cdn.quran.com/fonts/quran/hafs/v2/woff2';
const qcfLoadedFonts = new Set();

async function renderMushafQcf(pageNum, verses = null) {
    const container = document.getElementById('versesContainer');
    if (!container) return;

    // Gunakan verses yang sudah ada jika tersedia, jika tidak fetch
    if (verses) {
        container._versesData = verses;
        _fillPlaylist(verses);
    } else {
        fetchWithTimeout(
            `${API_CONFIG.baseUrl}/verses/by_page/${pageNum}` +
            `?language=${API_CONFIG.defaultParams.language}` +
            `&fields=verse_key,verse_number,chapter_id&per_page=50`
        ).then(data => {
            if (data.verses) {
                container._versesData = data.verses;
                _fillPlaylist(data.verses);
            }
        }).catch(() => {});
    }

    container.innerHTML = `<div class="text-center py-4">
        <div class="spinner-border text-success spinner-border-sm"></div>
        <p class="mt-2 text-muted small">Memuat mushaf QCF halaman ${pageNum}...</p>
    </div>`;

    try {
        const pad = String(pageNum).padStart(3, '0');
        const res = await fetch(`${QCF_LAYOUT_CDN}/page-${pad}.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status} — layout tidak tersedia`);
        const pageData = await res.json();

        // Buat wrapper
        const wrapper = document.createElement('div');
        wrapper.className = 'qcf-mushaf-page';
        wrapper.style.cssText = `
            max-width:var(--mushaf-max-w, 480px); margin:0 auto;
            background:#fffdf8;
            border:1px solid #ddd0b8;
            border-radius:6px;
            padding:16px 12px 20px;
            box-shadow:0 0 0 4px rgba(201,168,76,0.1), 0 4px 24px rgba(0,0,0,0.1);
            position:relative;
        `;

        // Inner gold border
        const innerBorder = document.createElement('div');
        innerBorder.style.cssText = 'position:absolute;inset:6px;border:1px solid rgba(201,168,76,0.2);border-radius:3px;pointer-events:none;z-index:0;';
        wrapper.appendChild(innerBorder);

        // Hitung threshold baris pendek
        const textLines = pageData.lines.filter(l => l.type === 'text' && l.words?.length > 0);
        const avgWords  = textLines.length
            ? textLines.reduce((s, l) => s + l.words.length, 0) / textLines.length : 8;
        const shortThreshold = Math.max(3, Math.floor(avgWords * 0.6));
        const isCenter = pageNum <= 2;
        const fontName = `p${pageNum}-v2`;
        const fallbackFont = "'UthmanicHafs','Traditional Arabic',serif";

        // Render lines dengan fallback font dulu
        pageData.lines.forEach(line => {
            const lineEl = document.createElement('div');

            if (line.type === 'surah-header') {
                lineEl.style.cssText = `text-align:center;padding:10px 8px 6px;margin:6px 0 3px;
                    border-top:1px solid rgba(201,168,76,0.4);border-bottom:1px solid rgba(201,168,76,0.4);
                    background:rgba(201,168,76,0.06);
                    font-family:${fallbackFont};font-size:0.95rem;color:#1a6b3c;font-weight:700;direction:rtl;`;
                lineEl.textContent = line.text || '';

            } else if (line.type === 'basmala') {
                lineEl.style.cssText = `text-align:center;padding:4px 0;direction:rtl;
                    font-family:${fallbackFont};font-size:1.3rem;line-height:2;`;
                lineEl.textContent = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
                lineEl.dataset.type = 'basmala';
                lineEl.dataset.qpcV2 = line.qpcV2 || '';

            } else if (line.type === 'text' && line.words?.length > 0) {
                const justify = isCenter ? 'center'
                    : (line.words.length > shortThreshold ? 'space-between' : 'center');
                lineEl.style.cssText = `display:flex;justify-content:${justify};align-items:baseline;
                    direction:rtl;padding:0 2px;flex-wrap:nowrap;overflow:hidden;width:100%;`;

                line.words.forEach(word => {
                    const parts = (word.location || '').split(':');
                    const surah = parts[0] || '0';
                    const verse = parts[1] || '0';

                    const span = document.createElement('span');
                    span.className = 'qcf-word';
                    span.dataset.surah  = surah;
                    span.dataset.verse  = verse;
                    span.dataset.qpcV2  = word.qpcV2 || '';
                    span.style.cssText  = `font-family:${fallbackFont};font-size:1.3rem;
                        line-height:2;cursor:pointer;padding:0 1px;border-radius:3px;
                        transition:background 0.15s;white-space:nowrap;flex-shrink:0;`;
                    span.textContent = word.word || '';

                    span.addEventListener('click', () => {
                        if (surah !== '0' && verse !== '0') {
                            if (span._clicking) return;
                            span._clicking = true;
                            setTimeout(() => { span._clicking = false; }, 500);
                            onMushafAyaClick(parseInt(surah), parseInt(verse));
                        }
                    });
                    span.addEventListener('mouseover', () => span.style.background = 'rgba(26,107,60,0.1)');
                    span.addEventListener('mouseout',  () => span.style.background = '');

                    lineEl.appendChild(span);
                });
            } else {
                return; // skip unknown types
            }

            wrapper.appendChild(lineEl);
        });

        // Page number
        const pageNumEl = document.createElement('div');
        pageNumEl.style.cssText = 'text-align:center;font-size:0.7rem;color:#7a6a58;margin-top:10px;font-family:sans-serif;letter-spacing:0.05em;';
        pageNumEl.textContent = `— ${pageNum} —`;
        wrapper.appendChild(pageNumEl);

        container.innerHTML = '';
        container.appendChild(wrapper);

        // Load QCF font lalu swap glyphs
        try {
            const fontLoaded = await loadQcfFontInline(pageNum);
            if (fontLoaded) {
                // Beri tanda pada wrapper bahwa font sudah siap
                wrapper.classList.add('qcf-ready');
                wrapper.style.fontFamily = `'${fontName}', ${fallbackFont}`;

                // Swap basmala — gunakan teks Unicode standar, bukan QCF encoding
                wrapper.querySelectorAll('[data-type="basmala"]').forEach(el => {
                    el.style.fontFamily = "'UthmanicHafs', 'Amiri', 'Traditional Arabic', serif";
                    el.textContent = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
                    el.style.fontSize = '2rem';
                    el.style.lineHeight = '2';
                    el.style.padding = '10px 0';
                    el.style.display = 'block';
                    el.style.textAlign = 'center';
                });
                // Swap words — verifikasi font benar-benar siap via document.fonts.check
                const qcfFont = `'${fontName}', ${fallbackFont}`;
                const fontReady = await document.fonts.load(`1em '${fontName}'`).then(() => true).catch(() => false);
                if (fontReady) {
                    wrapper.querySelectorAll('.qcf-word').forEach(span => {
                        const code = span.dataset.qpcV2;
                        if (code) {
                            span.style.fontFamily = qcfFont;
                            span.style.fontSize = '2.2rem';
                            span.style.lineHeight = '1.7';
                            span.innerHTML = code;
                        }
                    });
                }
                console.log(`✓ QCF content swapped for page ${pageNum}`);
            }
        } catch (fontErr) {
            console.warn('QCF font load failed, keeping fallback:', fontErr.message);
        }

        document.dispatchEvent(new CustomEvent('surahRendered'));

    } catch (e) {
        console.error('QCF render error:', e);
        container.innerHTML = `<div class="alert alert-warning m-3">
            <strong>Gagal memuat QCF:</strong> ${e.message}<br>
            <small>Beralih ke font Unicode...</small>
        </div>`;
        localStorage.setItem('qs_mushafFont', 'uthmanic');
        setTimeout(() => loadPage(currentMushafPage), 1500);
    }
}

async function loadQcfFontInline(pageNum) {
    const fontName = `p${pageNum}-v2`;
    if (qcfLoadedFonts.has(fontName)) return true;
    
    const urls = [
        `https://cdn.quran.com/fonts/quran/hafs/v2/woff2/p${pageNum}.woff2`,
        `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${pageNum}.woff2`
    ];

    for (const url of urls) {
        try {
            // Gunakan FontFace tanpa fetch manual untuk menghindari CORS
            const ff = new FontFace(fontName, `url('${url}')`, { display: 'block' });
            await ff.load();
            document.fonts.add(ff);
            qcfLoadedFonts.add(fontName);
            return true;
        } catch (e) {
            console.warn(`Font load failed for ${url}:`, e.message);
        }
    }
    return false;
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function groupByChapter(verses) {
    const groups = [];
    let cur = null;
    verses.forEach(v => {
        const chId = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
        if (!cur || cur.chapterId !== chId) {
            cur = { chapterId: chId, verses: [] };
            groups.push(cur);
        }
        cur.verses.push(v);
    });
    return groups;
}

function getSurahInfo(chapterId) {
    if (surahInfo && surahInfo.id === chapterId) return surahInfo;
    return null; // surah lain di halaman yang sama tidak ada datanya
}

// ─── HEADER SURAT ─────────────────────────────────────────────────────────────
function displaySurahHeader(surah, metadata) {
    // Update nama surat di header hijau atas
    const headerTitle = document.getElementById('surahHeaderTitle');
    const headerSub   = document.getElementById('surahHeaderSub');
    if (headerTitle) headerTitle.textContent = surah.name_simple;
    if (headerSub)   headerSub.textContent   = surah.name_arabic || '';

    document.title = `${surah.name_simple} - Mushaf-Qu`;

    // Header detail di konten (mode list)
    const header = document.querySelector('.surah-header');
    if (!header) return;

    header.innerHTML = `
        <div class="surah-title">
            <h1 class="arabic-text mb-1">${surah.name_arabic}</h1>
            <h2 class="mb-1">${surah.name_simple}</h2>
            <p class="surah-info text-muted mb-2">
                ${surah.verses_count} Ayat &bull;
                ${surah.revelation_place === 'makkah' ? 'Makkiyah' : 'Madaniyah'}
            </p>
            ${metadata?.short_text
                ? `<div class="surah-description text-muted small mb-3">${metadata.short_text}</div>`
                : ''}
        </div>`;

    header.style.display = surahViewMode === 'mushaf' ? 'none' : '';
}

// ─── SWITCH VIEW MODE ─────────────────────────────────────────────────────────
async function switchSurahViewMode(mode) {
    if (mode === surahViewMode) return;
    surahViewMode = mode;

    // Update class dan style tombol toggle
    document.querySelectorAll('.view-toggle button').forEach(btn => {
        const isActive = btn.dataset.mode === mode;
        btn.classList.toggle('active', isActive);
        // Update visual style
        btn.style.background = isActive ? 'white' : 'transparent';
        btn.style.color = isActive ? '#1a7a3c' : 'rgba(255,255,255,0.85)';
    });

    if (window.mushafSettings) {
        const s = window.mushafSettings.loadSettings();
        s.viewMode = mode;
        window.mushafSettings.saveSettings(s);
    }

    const header = document.querySelector('.surah-header');
    if (header) header.style.display = mode === 'mushaf' ? 'none' : '';

    // Re-render halaman saat ini dengan mode baru (tanpa scroll)
    await loadPage(currentMushafPage, false);
}

// ─── MUSHAF: KLIK AYAT ────────────────────────────────────────────────────────
function onMushafAyaClick(surahId, verseNumber) {
    const container = document.getElementById('versesContainer');
    if (!container) return;

    const vKey = `${surahId}:${verseNumber}`;

    // ── Mode QCF: highlight .qcf-word ──
    const isQcf = !!container.querySelector('.qcf-word');
    if (isQcf) {
        // Reset semua highlight
        container.querySelectorAll('.qcf-word').forEach(w => {
            w.style.background = '';
            w.style.borderRadius = '';
        });
        // Highlight ayat yang diklik
        container.querySelectorAll(`.qcf-word[data-surah="${surahId}"][data-verse="${verseNumber}"]`)
            .forEach(w => {
                w.style.background = 'rgba(201,168,76,0.25)';
                w.style.borderRadius = '3px';
            });
        // Scroll ke kata pertama
        const first = container.querySelector(`.qcf-word[data-surah="${surahId}"][data-verse="${verseNumber}"]`);
        if (first) first.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    } else {
        // ── Mode Unicode: highlight .aya-span ──
        container.querySelectorAll('.aya-number').forEach(el => el.classList.remove('playing'));
        container.querySelectorAll('.aya-span').forEach(el => el.classList.remove('aya-highlighted'));
        container.querySelectorAll(`.aya-number[data-verse-key="${vKey}"]`)
            .forEach(el => el.classList.add('playing'));
        const span = container.querySelector(`.aya-span[data-verse-key="${vKey}"]`);
        if (span) span.classList.add('aya-highlighted');

        // Tampilkan terjemahan
        const verse = (container._versesData || []).find(v => v.verse_key === vKey);
        if (verse) {
            const tr = verse.words
                ? verse.words.map(w => w.translation?.text || '').filter(Boolean).join(' ')
                : '';
            const panel   = document.getElementById('translationPanel');
            const content = document.getElementById('translationContent');
            if (panel && content) {
                content.innerHTML = `<div class="trans-item">
                    <span class="trans-key">${vKey}</span>
                    ${tr || '<em class="text-muted">Terjemahan tidak tersedia</em>'}
                </div>`;
                panel.classList.add('visible');
            }
        }
    }

    playVerse(surahId, verseNumber);
    if (window.mushafSettings) window.mushafSettings.saveLastRead(surahId, verseNumber);
}

function closeMushafTranslation() {
    document.getElementById('translationPanel')?.classList.remove('visible');
}

// ─── AUDIO ────────────────────────────────────────────────────────────────────
function playVerse(surahId, verseNumber) {
    const si = getSurahInfo(surahId);
    const surahName = si ? si.name_simple : ('Surah ' + surahId);

    if (!window.audioPlayer) {
        showError('Audio player belum siap');
        return;
    }

    // Highlight di mode list
    document.querySelectorAll('.verse-highlighted').forEach(el => el.classList.remove('verse-highlighted'));
    const el = document.getElementById(`verse-${verseNumber}`);
    if (el) el.classList.add('verse-highlighted');

    window.audioPlayer.playVerse(surahId, verseNumber, `${surahName} - Ayat ${verseNumber}`)
        .catch(err => {
            console.error('playVerse error:', err);
            showMessage('Gagal memutar ayat');
        });

    if (window.mushafSettings) window.mushafSettings.saveLastRead(surahId, verseNumber);
}

// ─── BOOKMARK ─────────────────────────────────────────────────────────────────
function toggleBookmark(surahId, verseNumber) {
    const vKey = `${surahId}:${verseNumber}`;
    const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
    const idx = bookmarks.findIndex(b => b.verseKey === vKey);

    if (idx >= 0) { bookmarks.splice(idx, 1); showMessage('Penanda dihapus'); }
    else { bookmarks.push({ verseKey: vKey, timestamp: new Date().toISOString() }); showMessage('Penanda ditambahkan'); }

    localStorage.setItem('bookmarks', JSON.stringify(bookmarks));

    const btn = document.querySelector(`#verse-${verseNumber} .bookmark-verse`);
    if (btn) {
        const isNow = idx < 0;
        btn.className = `btn btn-sm ${isNow ? 'btn-success' : 'btn-outline-success'} bookmark-verse`;
        btn.querySelector('i').className = `${isNow ? 'fas' : 'far'} fa-bookmark`;
    }
}

// ─── SHARE ────────────────────────────────────────────────────────────────────
function shareVerse(surahId, verseNumber) {
    const el = document.getElementById(`verse-${verseNumber}`);
    if (!el) return;
    const arabic = el.querySelector('.verse-text')?.textContent?.trim() || '';
    const tr     = el.querySelector('.verse-translation')?.textContent?.trim() || '';
    const text   = `${arabic}\n\n${tr}\n\n— Surah ${surahId}:${verseNumber}`;
    const url    = `${location.origin}${location.pathname}?id=${surahId}#verse-${verseNumber}`;

    if (navigator.share) {
        navigator.share({ title: 'Ayat Al-Quran', text, url }).catch(() => {});
    } else {
        navigator.clipboard?.writeText(text + '\n' + url)
            .then(() => showMessage('Ayat disalin ke clipboard'))
            .catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                showMessage('Ayat disalin ke clipboard');
            });
    }
}

// ─── SWIPE TOUCH (mobile) ─────────────────────────────────────────────────────
function initSwipe() {
    const area = document.getElementById('versesContainer');
    if (!area) return;

    let startX = 0, startY = 0, startTime = 0;

    area.addEventListener('touchstart', e => {
        startX    = e.touches[0].clientX;
        startY    = e.touches[0].clientY;
        startTime = Date.now();
    }, { passive: true });

    area.addEventListener('touchend', e => {
        const dx    = e.changedTouches[0].clientX - startX;
        const dy    = e.changedTouches[0].clientY - startY;
        const dt    = Date.now() - startTime;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        // Swipe valid: horizontal dominan, cukup jauh (>60px), cukup cepat (<400ms)
        if (absDx > 60 && absDx > absDy * 1.5 && dt < 400) {
            if (dx > 0) {
                // Geser kanan → halaman sebelumnya (RTL)
                navigatePageWithAnim(-1, 'reverse');
            } else {
                // Geser kiri → halaman berikutnya (RTL)
                navigatePageWithAnim(1, 'forward');
            }
        }
    }, { passive: true });
}

function navigatePageWithAnim(delta, dir) {
    const next = currentMushafPage + delta;
    if (next < 1 || next > 604) return;

    // Animasi slide
    const area = document.getElementById('versesContainer');
    if (area) {
        area.classList.remove('slide-in', 'slide-in-reverse');
        void area.offsetWidth;
        area.classList.add(dir === 'forward' ? 'slide-in' : 'slide-in-reverse');
        setTimeout(() => area.classList.remove('slide-in', 'slide-in-reverse'), 300);
    }

    currentMushafPage = next;
    loadPageFree(next);
}

// ─── DOM READY ────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const audioContainer = document.getElementById('audioPlayerContainer');
    if (audioContainer && window.createAudioControls) window.createAudioControls(audioContainer);

    if (window.mushafSettings) {
        window.mushafSettings.applySettings();
        surahViewMode = window.mushafSettings.loadSettings().viewMode || 'list';
    }

    document.querySelectorAll('.view-toggle button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === surahViewMode);
    });

    // Bind tombol navigasi halaman
    document.querySelectorAll('.page-prev-btn').forEach(btn => {
        btn.addEventListener('click', () => navigatePage(-1));
    });
    document.querySelectorAll('.page-next-btn').forEach(btn => {
        btn.addEventListener('click', () => navigatePage(1));
    });

    // Highlight + update ikon tombol play per ayat
    document.addEventListener('audioPlayer:play', (e) => {
        const data = e.detail?.data;
        if (!data) return;

        // Reset semua tombol play ke ikon play
        document.querySelectorAll('.btn-play-verse').forEach(btn => {
            btn.innerHTML = '<i class="fas fa-play"></i>';
            btn.classList.remove('btn-success');
            btn.classList.add('btn-outline-success');
        });

        // Set tombol ayat yang sedang putar jadi pause
        const vKey = `${data.surahId}:${data.verseNumber}`;
        const playBtn = document.querySelector(`.btn-play-verse[data-verse-key="${vKey}"]`);
        if (playBtn) {
            playBtn.innerHTML = '<i class="fas fa-pause"></i>';
            playBtn.classList.remove('btn-outline-success');
            playBtn.classList.add('btn-success');
        }

        // Highlight
        document.querySelectorAll('.verse-highlighted, .aya-number.playing, .aya-span.aya-highlighted')
            .forEach(el => el.classList.remove('verse-highlighted', 'playing', 'aya-highlighted'));
        const verseEl = document.getElementById(`verse-${data.verseNumber}`);
        if (verseEl) { verseEl.classList.add('verse-highlighted'); verseEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        document.querySelectorAll(`.aya-number[data-verse-key="${vKey}"]`).forEach(el => el.classList.add('playing'));
        const span = document.querySelector(`.aya-span[data-verse-key="${vKey}"]`);
        if (span) span.classList.add('aya-highlighted');
    });

    document.addEventListener('audioPlayer:pause', () => {
        // Kembalikan semua tombol ke ikon play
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

    initSwipe();
    loadSurahDetails();
});

// ─── KEYBOARD ─────────────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft')  navigatePage(1);   // RTL: kiri = maju
    if (e.key === 'ArrowRight') navigatePage(-1);  // RTL: kanan = mundur
});

// ─── SCROLL SAVE (mode list) ──────────────────────────────────────────────────
let scrollTimer = null;
window.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
        for (const verse of document.querySelectorAll('.verse-item')) {
            const rect = verse.getBoundingClientRect();
            if (rect.top >= 0 && rect.top <= window.innerHeight / 2) {
                const vn = verse.dataset.verseNumber;
                const si = verse.dataset.surahId;
                if (vn && si && window.mushafSettings) window.mushafSettings.saveLastRead(si, vn);
                break;
            }
        }
    }, 500);
});
