// API Configuration
const API_CONFIG = {
    baseUrl: 'https://api.quran.com/api/v4',
    defaultParams: { language: 'id' }
};

function toggleLoading(show) {
    const el = document.getElementById('loading');
    if (el) el.style.display = show ? 'block' : 'none';
}

function showError(message) {
    const el = document.getElementById('errorContainer');
    if (el) {
        el.innerHTML = `<div class="alert alert-danger">${message}</div>`;
        el.style.display = 'block';
    }
    toggleLoading(false);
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

// ── Data ──────────────────────────────────────────────────────────────────────
let surahs   = [];
let juzData  = [];

async function fetchAllChapters() {
    try {
        const data = await fetchWithTimeout(
            `${API_CONFIG.baseUrl}/chapters?language=${API_CONFIG.defaultParams.language}`
        );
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
        showError('Gagal memuat daftar surat. Periksa koneksi internet.');
    }
}

async function fetchJuzDataFromAPI() {
    try {
        const data = await fetchWithTimeout(`${API_CONFIG.baseUrl}/juzs`);
        juzData = data.juzs.map(j => {
            const firstSurahId = Object.keys(j.verse_mapping)[0];
            const firstAyah = j.verse_mapping[firstSurahId].split('-')[0];
            const si = surahs.find(s => s.number === parseInt(firstSurahId));
            return {
                juz: j.juz_number,
                startSurah: si ? si.name : `Surah ${firstSurahId}`,
                startAyah: `${firstSurahId}:${firstAyah}`
            };
        });
    } catch (e) {
        juzData = Array.from({ length: 30 }, (_, i) => ({ juz: i + 1, startSurah: '', startAyah: '' }));
    }
}

// ── Nomor surat — badge segi delapan SVG ──────────────────────────────────────
function surahBadge(num) {
    return `
    <div class="surah-num-badge">
        <svg viewBox="0 0 42 42" xmlns="http://www.w3.org/2000/svg">
            <polygon points="21,2 28,6 35,6 39,13 39,21 35,28 28,36 21,40 14,36 7,28 3,21 3,13 7,6 14,6"
                     fill="none" stroke="#1a6b3c" stroke-width="1.5"/>
        </svg>
        <span class="num-text">${num}</span>
    </div>`;
}

// ── Render Surah List ─────────────────────────────────────────────────────────
function createSurahCards(surahsToShow = surahs) {
    // Render ke #surahList saja — search box ada di HTML statis
    const listEl = document.getElementById('surahList');
    if (!listEl) return;
    listEl.innerHTML = renderSurahItems(surahsToShow);

    // Bind search box (hanya sekali — cek flag)
    if (!window._surahSearchBound) {
        window._surahSearchBound = true;
        const box = document.getElementById('surahSearchBox');
        if (box) {
            box.addEventListener('input', e => {
                const q = e.target.value.trim().toLowerCase();
                const filtered = q
                    ? surahs.filter(s =>
                        s.name.toLowerCase().includes(q) ||
                        s.translation.toLowerCase().includes(q) ||
                        s.number.toString().includes(q))
                    : surahs;
                const el = document.getElementById('surahList');
                if (el) el.innerHTML = renderSurahItems(filtered);
            });
        }
    }
}

function renderSurahItems(list) {
    if (list.length === 0) {
        return `<div class="empty-state"><i class="fas fa-search"></i>Tidak ditemukan</div>`;
    }
    return list.map(s => `
    <a href="surah.html?id=${s.number}" class="surah-item">
        ${surahBadge(s.number)}
        <div class="surah-info-col">
            <div class="surah-name-latin">${s.name}</div>
            <div class="surah-meta">${s.translation} &bull; ${s.verses_count} Ayat &bull; ${s.location}</div>
        </div>
        <div class="surah-name-ar">${s.nameArabic}</div>
    </a>`).join('');
}

// ── Render Halaman ────────────────────────────────────────────────────────────
// Data cache: { page, surahName, verseKey, arabicPreview }
let pageListData = [];
let pageListLoading = false;

async function loadPages() {
    const container = document.getElementById('pageContainer');
    if (!container) return;

    // Ubah container ke list style
    container.className = '';
    container.style.cssText = '';

    // Cek cache localStorage
    const cached = localStorage.getItem('pageListCache');
    if (cached) {
        try {
            pageListData = JSON.parse(cached);
            renderPageList(container, pageListData);
            return;
        } catch (e) { localStorage.removeItem('pageListCache'); }
    }

    // Belum ada cache — render placeholder dulu, fetch di background
    renderPageListPlaceholder(container);
    if (!pageListLoading) fetchPageListData(container);
}

function renderPageListPlaceholder(container) {
    // Render 604 item dengan placeholder teks Arab
    container.innerHTML = Array.from({ length: 604 }, (_, i) => {
        const p = i + 1;
        return `
        <a href="page.html?page=${p}" class="page-list-item" id="pli-${p}">
            <div class="page-list-info">
                <div class="page-list-title">Halaman ${p}</div>
                <div class="page-list-sub" id="plsub-${p}">Memuat...</div>
            </div>
            <div class="page-list-arabic" id="plar-${p}"></div>
        </a>`;
    }).join('');
}

function renderPageList(container, data) {
    container.innerHTML = data.map(d => `
    <a href="page.html?page=${d.page}" class="page-list-item">
        <div class="page-list-info">
            <div class="page-list-title">Halaman ${d.page}</div>
            <div class="page-list-sub">${d.surahName} ${d.verseKey}</div>
        </div>
        <div class="page-list-arabic">${d.arabicPreview}</div>
    </a>`).join('');
}

async function fetchPageListData(container) {
    if (pageListLoading) return;
    pageListLoading = true;

    // Fetch semua halaman sekaligus via endpoint juzs + chapters
    // Strategi: gunakan data dari allVerses yang sudah ada di surahs
    // Fetch 1 request: verses/by_page per halaman terlalu berat (604 request)
    // Solusi: fetch metadata dari quran.com /pages endpoint atau gunakan
    // data ayat pertama tiap halaman dari verses/by_chapter dengan page_number

    // Kita build dari data surahs yang sudah ada:
    // Setiap surah punya page_number di ayat pertamanya
    // Fetch semua chapter dengan field pages
    try {
        const data = await fetchWithTimeout(
            `${API_CONFIG.baseUrl}/chapters?language=${API_CONFIG.defaultParams.language}`
        );

        // Build map: page -> { surahName, verseKey }
        // Dari data chapter kita tidak punya page_number langsung
        // Fetch verses batch: ambil ayat pertama tiap halaman via 1 request per 30 halaman
        // Lebih efisien: fetch /verses/by_page/1..604 tapi batch 10 sekaligus

        const pageMap = {};
        const BATCH = 10;
        const TOTAL = 604;

        for (let start = 1; start <= TOTAL; start += BATCH) {
            const end = Math.min(start + BATCH - 1, TOTAL);
            const promises = [];
            for (let p = start; p <= end; p++) {
                promises.push(
                    fetchWithTimeout(
                        `${API_CONFIG.baseUrl}/verses/by_page/${p}` +
                        `?fields=text_uthmani,verse_key,chapter_id&per_page=1&page=1`,
                        8000
                    ).then(d => ({ page: p, data: d })).catch(() => ({ page: p, data: null }))
                );
            }
            const results = await Promise.all(promises);
            results.forEach(r => {
                if (r.data?.verses?.length > 0) {
                    const v = r.data.verses[0];
                    const chId = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
                    const si = surahs.find(s => s.number === chId);
                    pageMap[r.page] = {
                        page: r.page,
                        surahName: si ? si.name : `Surah ${chId}`,
                        verseKey: v.verse_key,
                        arabicPreview: v.text_uthmani
                            ? v.text_uthmani.split(' ').slice(0, 5).join(' ')
                            : ''
                    };
                } else {
                    pageMap[r.page] = {
                        page: r.page,
                        surahName: '',
                        verseKey: '',
                        arabicPreview: ''
                    };
                }

                // Update DOM item yang sudah ada
                const subEl = document.getElementById(`plsub-${r.page}`);
                const arEl  = document.getElementById(`plar-${r.page}`);
                if (subEl && pageMap[r.page].surahName) {
                    subEl.textContent = `${pageMap[r.page].surahName} ${pageMap[r.page].verseKey}`;
                }
                if (arEl) arEl.textContent = pageMap[r.page].arabicPreview;
            });
        }

        pageListData = Array.from({ length: TOTAL }, (_, i) => pageMap[i + 1] || { page: i + 1, surahName: '', verseKey: '', arabicPreview: '' });
        localStorage.setItem('pageListCache', JSON.stringify(pageListData));

    } catch (e) {
        console.error('Error fetching page list:', e);
    } finally {
        pageListLoading = false;
    }
}

// ── Render Juz ────────────────────────────────────────────────────────────────
function loadJuz() {
    const container = document.getElementById('juzContainer');
    if (!container) return;

    if (juzData.length === 0) {
        container.innerHTML = `<div class="empty-state"><div class="spinner-border text-success mb-2"></div><br>Memuat Juz...</div>`;
        return;
    }

    container.innerHTML = juzData.map(j => `
    <a href="page.html?juz=${j.juz}" class="juz-item">
        <div class="juz-badge">${j.juz}</div>
        <div class="juz-info">
            <div class="juz-title">Juz ${j.juz}</div>
            ${j.startSurah ? `<div class="juz-sub">Mulai dari ${j.startSurah} (${j.startAyah})</div>` : ''}
        </div>
    </a>`).join('');
}

// ── Render Hizb ───────────────────────────────────────────────────────────────
function loadHizb() {
    const container = document.getElementById('hizbContainer');
    if (!container) return;

    container.innerHTML = Array.from({ length: 60 }, (_, i) => i + 1).map(h => `
    <a href="page.html?hizb=${h}" class="grid-card">
        <div class="grid-num">${h}</div>
        <div class="grid-label">Hizb ${h}</div>
    </a>`).join('');
}

// ── Render Bookmark ───────────────────────────────────────────────────────────
function loadBookmarks() {
    const container = document.getElementById('bookmarkContainer');
    if (!container) return;

    const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
    if (bookmarks.length === 0) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-bookmark"></i>Belum ada penanda</div>`;
        return;
    }

    container.innerHTML = bookmarks.map(b => {
        const [surahId, verseNum] = b.verseKey.split(':');
        const surah = surahs.find(s => s.number === parseInt(surahId));
        const date = new Date(b.timestamp).toLocaleDateString('id-ID');
        return `
        <a href="surah.html?id=${surahId}#verse-${verseNum}" class="bookmark-item">
            <div class="bookmark-icon"><i class="fas fa-bookmark"></i></div>
            <div class="bookmark-info">
                <div class="b-title">${surah ? surah.name : 'Surah ' + surahId}</div>
                <div class="b-sub">Ayat ${verseNum} &bull; ${date}</div>
            </div>
            <div class="surah-name-ar" style="font-size:1.1rem; color:#c9a84c;">
                ${surah ? surah.nameArabic : ''}
            </div>
        </a>`;
    }).join('');
}

// ── Render Riwayat ────────────────────────────────────────────────────────────
function loadHistory() {
    const container = document.getElementById('historyContainer');
    if (!container) return;

    const items = [];

    try {
        const lr = JSON.parse(localStorage.getItem('lastRead') || 'null');
        if (lr?.surah) {
            const s = surahs.find(x => x.number === parseInt(lr.surah));
            items.push({
                title: s ? s.name : 'Surah ' + lr.surah,
                sub: `Ayat ${lr.verse}`,
                url: `surah.html?id=${lr.surah}#verse-${lr.verse}`,
                date: lr.timestamp,
                icon: 'fa-book-open'
            });
        }
    } catch (e) {}

    try {
        const settings = window.mushafSettings?.loadSettings();
        if (settings?.lastRead?.type) {
            const lr = settings.lastRead;
            const label = lr.type === 'page' ? 'Halaman' : (lr.type === 'juz' ? 'Juz' : 'Hizb');
            items.push({
                title: `${label} ${lr.number}`,
                sub: 'Halaman Bacaan',
                url: `page.html?${lr.type}=${lr.number}`,
                date: lr.timestamp,
                icon: 'fa-file-alt'
            });
        }
    } catch (e) {}

    if (items.length === 0) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-history"></i>Belum ada riwayat bacaan</div>`;
        return;
    }

    container.innerHTML = items.map(item => `
    <a href="${item.url}" class="history-item">
        <div class="history-icon"><i class="fas ${item.icon}"></i></div>
        <div class="history-info">
            <div class="h-title">${item.title}</div>
            <div class="h-sub">${item.sub} &bull; ${new Date(item.date).toLocaleDateString('id-ID')}</div>
        </div>
        <i class="fas fa-chevron-right text-muted" style="font-size:0.8rem;"></i>
    </a>`).join('');
}

// ── Pencarian global (dari header search) ────────────────────────────────────
function performSearch(query) {
    const q = query.trim().toLowerCase();
    // Cari di tab surat dulu
    const box = document.getElementById('surahSearchBox');
    if (box) { box.value = query; box.dispatchEvent(new Event('input')); }
    // Switch ke tab surat
    switchTab('surat');
}

// ── DOMContentLoaded ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    toggleLoading(true);
    if (window.mushafSettings) window.mushafSettings.applySettings();

    // Loading placeholder
    const sc = document.getElementById('surahList');
    if (sc) sc.innerHTML = `<div class="empty-state"><div class="spinner-border text-success mb-2"></div><br>Memuat daftar surat...</div>`;

    await fetchAllChapters();
    createSurahCards();
    toggleLoading(false);

    // Search dari header
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', e => performSearch(e.target.value));
    }

    // Tab events (custom event dari alquran.html)
    document.addEventListener('tabShown', async e => {
        const tab = e.detail.tab;
        switch (tab) {
            case 'surat':    createSurahCards(); break;
            case 'halaman':  loadPages(); break;
            case 'juz':
                if (juzData.length === 0) await fetchJuzDataFromAPI();
                loadJuz();
                break;
            case 'hizb':     loadHizb(); break;
            case 'bookmark': loadBookmarks(); break;
            case 'history':  loadHistory(); break;
        }
    });
});
