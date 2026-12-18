/**
 * Zadud Tilawah - Mesin Pencarian Ayat Al-Qur'an 30 Juz & Interaktif Mushaf
 * Dilengkapi Papan Tuts Hijaiyah Sentuh (Keyboard Arab Visual Interaktif)
 * dan Modal Kutipan Mushaf Otentik Rasm 'Utsmani.
 */

(function() {
  let isDataLoading = false;
  let quranDataReady = false;

  // Normalisasi harakat untuk pencocokan teks gundul
  function normalizeArabic(text) {
    if (!text) return '';
    return text
      .replace(/\u0670/g, 'ا') // Alif Khanjariyah / Dagger Alif -> Alif
      .replace(/[\u064B-\u065F\u06D6-\u06ED]/g, '') // Buang harakat & tanda waqaf
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .trim();
  }

  // Lazy load korpus quran-data.js dengan multi-path fallback
  window.ensureQuranData = function(callback) {
    if (window.ZT_QURAN_DATA && window.ZT_QURAN_DATA.length > 0) {
      quranDataReady = true;
      if (callback) callback();
      return;
    }
    if (isDataLoading) {
      const checkInterval = setInterval(() => {
        if (window.ZT_QURAN_DATA) {
          clearInterval(checkInterval);
          if (callback) callback();
        }
      }, 100);
      return;
    }

    isDataLoading = true;
    
    // Tentukan path kandidat agar tahan di semua konfigurasi URL
    const candidatePaths = [
      './js/quran-data.js',
      '/modul-tahsin/js/quran-data.js',
      'js/quran-data.js',
      '/js/quran-data.js'
    ];

    let currentIdx = 0;
    function tryLoadNextPath() {
      if (currentIdx >= candidatePaths.length) {
        isDataLoading = false;
        console.error('Semua path korpus Al-Qur\'an gagal dimuat.');
        alert('Maaf, berkas data Al-Qur\'an (quran-data.js) tidak dapat dimuat.');
        return;
      }
      const p = candidatePaths[currentIdx++];
      const script = document.createElement('script');
      script.src = p;
      script.onload = () => {
        isDataLoading = false;
        quranDataReady = true;
        if (callback) callback();
      };
      script.onerror = () => {
        script.remove();
        tryLoadNextPath();
      };
      document.head.appendChild(script);
    }

    tryLoadNextPath();
  };

  // State pencarian aktif
  window.currentQuranSearch = {
    searchQuery: '', // Teks yang sedang diketik/disusun
    condition: 'all', // 'all', 'sukun', 'tasydid', 'awal'
    results: [],
    displayedCount: 15
  };

  // 29 Huruf Hijaiyah untuk Papan Tuts Sentuh
  const HIJAIYAH_KEYS = [
    'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 
    'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 
    'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 
    'ك', 'ل', 'م', 'ن', 'هـ', 'و', 'ي', 'ء'
  ];

  // Buka Modal Pencarian Ayat Berdasarkan Huruf Tertentu
  window.searchQuranByLetter = function(letterChar, condition) {
    if (!condition) condition = 'all';
    if (!letterChar) return;
    const cleanLetter = letterChar.trim().replace(/[\u064B-\u065F]/g, '');

    window.currentQuranSearch.searchQuery = cleanLetter;
    window.currentQuranSearch.condition = condition;
    window.currentQuranSearch.displayedCount = 15;

    if (window.closeZtLetterModal) {
      window.closeZtLetterModal();
    }
    if (window.closeMushafVerseModal) {
      window.closeMushafVerseModal();
    }

    openQuranSearchModal();
    renderInteractiveSearchUI();
    executeLiveSearch();
  };

  // Buka Modal Pencarian Umum dari Toolbar
  window.openGlobalQuranSearch = function() {
    window.currentQuranSearch.searchQuery = '';
    window.currentQuranSearch.condition = 'all';
    window.currentQuranSearch.displayedCount = 15;

    openQuranSearchModal();
    renderInteractiveSearchUI();
  };

  function openQuranSearchModal() {
    const modal = document.getElementById('ztQuranSearchModal');
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  window.closeQuranSearchModal = function(e) {
    if (e) e.stopPropagation();
    const modal = document.getElementById('ztQuranSearchModal');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  };

  // Fungsi Tambah Huruf ke Kolom Pencarian (Bisa Nyambung)
  window.appendQuranLetter = function(char) {
    const charToAdd = (char === 'هـ') ? 'ه' : char;
    window.currentQuranSearch.searchQuery += charToAdd;
    updateSearchInputDisplay();
    executeLiveSearch();
  };

  // Fungsi Hapus Satu Karakter (Backspace)
  window.backspaceQuranQuery = function() {
    const current = window.currentQuranSearch.searchQuery;
    if (current.length > 0) {
      window.currentQuranSearch.searchQuery = current.slice(0, -1);
      updateSearchInputDisplay();
      executeLiveSearch();
    }
  };

  // Fungsi Tambah Spasi
  window.spaceQuranQuery = function() {
    const current = window.currentQuranSearch.searchQuery;
    if (current.length > 0 && !current.endsWith(' ')) {
      window.currentQuranSearch.searchQuery += ' ';
      updateSearchInputDisplay();
      executeLiveSearch();
    }
  };

  // Fungsi Reset / Bersihkan Kolom Pencarian
  window.clearQuranQuery = function() {
    window.currentQuranSearch.searchQuery = '';
    updateSearchInputDisplay();
    executeLiveSearch();
  };

  // Update Teks di Input Element
  function updateSearchInputDisplay() {
    const input = document.getElementById('quranSearchInputBox');
    if (input) {
      input.value = window.currentQuranSearch.searchQuery;
    }
  }

  // Render Keseluruhan UI Pencarian & Papan Tuts Hijaiyah Sentuh
  function renderInteractiveSearchUI() {
    const header = document.getElementById('ztQuranSearchHeader');
    if (!header) return;

    let keysHtml = HIJAIYAH_KEYS.map(k => 
      '<button class="ar-key-btn" onclick="appendQuranLetter(\'' + k + '\')" title="Ketik ' + k + '">' + k + '</button>'
    ).join('');

    header.innerHTML = 
      '<div class="quran-search-panel-head">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
          '<h3 style="margin:0; font-size:1.15rem; color:#0f172a; display:flex; align-items:center; gap:8px;">' +
            '<span>📖</span> Pencarian Ayat Al-Qur\'an 30 Juz' +
          '</h3>' +
          '<div id="quranResultCounter" style="font-size:0.82rem; font-weight:600; color:#0284c7;"></div>' +
        '</div>' +

        '<!-- INPUT BOX PENCARIAN -->' +
        '<div class="quran-search-input-wrap">' +
          '<input type="text" id="quranSearchInputBox" value="' + (window.currentQuranSearch.searchQuery || '') + '" ' +
            'placeholder="Klik huruf-huruf di bawah untuk menyusun kata..." dir="rtl" ' +
            'oninput="window.currentQuranSearch.searchQuery = this.value; executeLiveSearch();" />' +
          '<button class="btn-input-action" onclick="backspaceQuranQuery()" title="Hapus Satu Huruf (Backspace)">⌫ Hapus</button>' +
          '<button class="btn-input-action" onclick="spaceQuranQuery()" title="Spasi">␣ Spasi</button>' +
          '<button class="btn-input-action clear" onclick="clearQuranQuery()" title="Hapus Semua">✕ Reset</button>' +
        '</div>' +

        '<!-- PAPAN TUTS HIJAIYAH SENTUH (KLIK UNTUK MENYAMBUNG KATA) -->' +
        '<div class="quran-virtual-keyboard">' +
          '<div class="quran-vk-title">' +
            '<span>👇 KLIK HURUF HIJAIYAH UNTUK MENYUSUN KATA (OTOMATIS TERSAMBUNG):</span>' +
          '</div>' +
          '<div class="ar-keys-grid" dir="rtl">' + keysHtml + '</div>' +
        '</div>' +

        '<!-- FILTER KONDISI TAJWID (JIKA MENCARI 1 HURUF) -->' +
        '<div id="quranConditionFilterWrap" style="margin-top:10px; display:none; align-items:center; gap:8px;">' +
          '<span style="font-size:0.78rem; font-weight:600; color:#64748b;">Filter Kondisi:</span>' +
          '<div style="display:flex; gap:6px;">' +
            '<button class="btn-filter-quran active" id="btnCond-all" onclick="changeConditionFilter(\'all\')">Semua</button>' +
            '<button class="btn-filter-quran" id="btnCond-sukun" onclick="changeConditionFilter(\'sukun\')">Sukun</button>' +
            '<button class="btn-filter-quran" id="btnCond-tasydid" onclick="changeConditionFilter(\'tasydid\')">Bertasydid</button>' +
            '<button class="btn-filter-quran" id="btnCond-awal" onclick="changeConditionFilter(\'awal\')">Awal Kata</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  window.changeConditionFilter = function(cond) {
    window.currentQuranSearch.condition = cond;
    document.querySelectorAll('.btn-filter-quran').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById('btnCond-' + cond);
    if (activeBtn) activeBtn.classList.add('active');
    executeLiveSearch();
  };

  // Eksekusi Pencarian Live
  function executeLiveSearch() {
    const rawQuery = (window.currentQuranSearch.searchQuery || '').trim();
    const filterWrap = document.getElementById('quranConditionFilterWrap');

    if (!rawQuery) {
      if (filterWrap) filterWrap.style.display = 'none';
      renderEmptyState();
      return;
    }

    if (rawQuery.length === 1 && filterWrap) {
      filterWrap.style.display = 'flex';
    } else if (filterWrap) {
      filterWrap.style.display = 'none';
    }

    showLoadingState();

    window.ensureQuranData(() => {
      const data = window.ZT_QURAN_DATA || [];
      const cond = window.currentQuranSearch.condition;

      const refMatch = rawQuery.match(/^(\d+)\s*[:\s-]\s*(\d+)$/);
      let results = [];

      if (refMatch) {
        const sTarget = parseInt(refMatch[1], 10);
        const aTarget = parseInt(refMatch[2], 10);
        results = data.filter(item => item.s === sTarget && item.a === aTarget);
      } else if (rawQuery.length === 1) {
        let regex = null;
        if (cond === 'sukun') {
          regex = new RegExp(rawQuery + '[ْۡ]|' + rawQuery + '(?=\\s|$)', 'g');
        } else if (cond === 'tasydid') {
          regex = new RegExp(rawQuery + 'ّ', 'g');
        } else if (cond === 'awal') {
          regex = new RegExp('(?:^|\\s)' + rawQuery, 'g');
        } else {
          regex = new RegExp(rawQuery, 'g');
        }

        results = data.filter(item => regex.test(item.t));
      } else {
        const cleanQ = normalizeArabic(rawQuery);
        results = data.filter(item => {
          const normText = normalizeArabic(item.t);
          return normText.includes(cleanQ) || item.t.includes(rawQuery);
        });
      }

      window.currentQuranSearch.results = results;
      renderResultsList();
    });
  }

  function showLoadingState() {
    const container = document.getElementById('ztQuranSearchResults');
    if (container) {
      container.innerHTML = 
        '<div style="text-align:center; padding:30px 20px; color:#64748b;">' +
          '<div style="font-size:2rem; margin-bottom:8px;">⏳</div>' +
          '<div style="font-weight:600; font-size:0.95rem;">Sedang mencari ayat...</div>' +
        '</div>';
    }
  }

  function renderEmptyState() {
    const counter = document.getElementById('quranResultCounter');
    if (counter) counter.textContent = '';
    const container = document.getElementById('ztQuranSearchResults');
    if (container) {
      container.innerHTML = 
        '<div style="text-align:center; padding:35px 20px; color:#64748b;">' +
          '<div style="font-size:2.5rem; margin-bottom:8px;">👆</div>' +
          '<div style="font-weight:700; font-size:1.05rem; color:#0f3d5c;">Klik Huruf Hijaiyah di Atas</div>' +
          '<div style="font-size:0.85rem; margin-top:4px;">Huruf yang diklik akan otomatis tersambung di kolom teks dan menampilkan ayat Al-Qur\'an secara instan!</div>' +
        '</div>';
    }
  }

  function renderResultsList() {
    const container = document.getElementById('ztQuranSearchResults');
    const counter = document.getElementById('quranResultCounter');
    if (!container) return;

    const { searchQuery, results, displayedCount } = window.currentQuranSearch;

    if (counter) {
      counter.textContent = 'Ditemukan ' + results.length.toLocaleString('id-ID') + ' ayat';
    }

    if (results.length === 0) {
      container.innerHTML = 
        '<div style="text-align:center; padding:35px 20px; color:#64748b;">' +
          '<div style="font-size:2.2rem; margin-bottom:8px;">📖</div>' +
          '<div style="font-weight:600; font-size:1rem;">Tidak ada ayat yang cocok dengan kata: ' + searchQuery + '</div>' +
          '<div style="font-size:0.85rem; margin-top:4px;">Coba gunakan huruf lain atau klik ⌫ untuk mengurangi huruf.</div>' +
        '</div>';
      return;
    }

    const itemsToShow = results.slice(0, displayedCount);

    function highlightQuery(fullText) {
      if (searchQuery.length === 1) {
        const regex = new RegExp('(' + searchQuery + '[ّْۡـَـِـُـًـٍـٌ]*)', 'g');
        return fullText.replace(regex, '<mark class="quran-hl">$1</mark>');
      } else {
        const cleanQ = normalizeArabic(searchQuery);
        if (cleanQ.length > 0) {
          const words = fullText.split(' ');
          return words.map(w => {
            if (normalizeArabic(w).includes(cleanQ)) {
              return '<mark class="quran-hl">' + w + '</mark>';
            }
            return w;
          }).join(' ');
        }
      }
      return fullText;
    }

    let cardsHtml = itemsToShow.map(item => 
      '<div class="quran-verse-card">' +
        '<div class="quran-verse-head">' +
          '<span class="quran-verse-ref">' +
            '📍 <strong>' + item.sn + '</strong> (سُورَةُ ' + item.sna + ') : Ayat ' + item.a +
          '</span>' +
          '<button class="btn-copy-verse" onclick="copyVerseText(\'' + escapeJsString(item.t) + '\', \'QS. ' + item.sn + ': ' + item.a + '\')" title="Salin Teks Ayat">' +
            '📋 Salin' +
          '</button>' +
        '</div>' +
        '<div class="quran-verse-text" dir="rtl">' +
          highlightQuery(item.t) + ' <span class="quran-verse-num">﴿' + item.a + '﴾</span>' +
        '</div>' +
      '</div>'
    ).join('');

    if (displayedCount < results.length) {
      cardsHtml += 
        '<div style="text-align:center; margin-top:16px;">' +
          '<button class="btn-nav-letter" onclick="loadMoreQuranResults()" style="padding:10px 20px; font-weight:700; background:#f0f9ff; border-color:#0284c7; color:#0284c7;">' +
            'Muat 15 Ayat Berikutnya (' + (results.length - displayedCount) + ' tersisa) ➔' +
          '</button>' +
        '</div>';
    }

    container.innerHTML = cardsHtml;
  }

  window.loadMoreQuranResults = function() {
    window.currentQuranSearch.displayedCount += 15;
    renderResultsList();
  };

  window.copyVerseText = function(text, ref) {
    const full = text + ' (' + ref + ')';
    navigator.clipboard.writeText(full).then(() => {
      alert('Ayat berhasil disalin ke clipboard:\n' + full);
    }).catch(err => {
      console.error('Clipboard copy failed:', err);
    });
  };

  function escapeJsString(str) {
    return str.replace(/'/g, "\\'").replace(/"/g, '\\"')
              .replace(/\n/g, ' ')
              .replace(/\r/g, '');
  }

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      window.closeQuranSearchModal();
      window.closeMushafVerseModal();
    }
  });


  // ========================================================
  // MODAL KUTIPAN MUSHAF (KLIK CONTOH TAJWID -> AYAT AL-QUR'AN)
  // ========================================================

  window.openQuranVerseModal = function(sampleWord, sTarget, aTarget) {
    if (!sampleWord) return;
    const cleanWord = sampleWord.trim();

    // Pastikan modal element ada di DOM
    ensureMushafModalDom();

    const modal = document.getElementById('ztMushafVerseModal');
    const content = document.getElementById('ztMushafVerseContent');
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }

    if (content) {
      content.innerHTML = 
        '<div style="text-align:center; padding:40px 20px; color:#64748b;">' +
          '<div style="font-size:2rem; margin-bottom:8px;">⏳</div>' +
          '<div style="font-weight:600; font-size:1rem;">Memuat ayat Al-Qur\'an untuk contoh: <strong style="color:#0f3d5c;">' + cleanWord + '</strong>...</div>' +
        '</div>';
    }

    window.ensureQuranData(() => {
      const data = window.ZT_QURAN_DATA || [];
      let primaryAyah = null;
      let otherMatches = [];

      if (sTarget && aTarget) {
        primaryAyah = data.find(item => item.s === sTarget && item.a === aTarget);
      }

      const normWord = normalizeArabic(cleanWord);
      const matches = data.filter(item => {
        return normalizeArabic(item.t).includes(normWord);
      });

      if (!primaryAyah) {
        if (matches.length > 0) {
          // Prioritas: Al-Fatihah, lalu Juz 30 (Surah >= 78), lalu lainnya
          const juz30 = matches.find(m => m.s === 1 || m.s >= 78);
          primaryAyah = juz30 || matches[0];
        }
      }

      if (matches.length > 0) {
        otherMatches = matches.filter(m => !(primaryAyah && m.s === primaryAyah.s && m.a === primaryAyah.a)).slice(0, 3);
      }

      renderMushafVerseModal(cleanWord, primaryAyah, otherMatches, matches.length);
    });
  };

  window.closeMushafVerseModal = function(e) {
    if (e) e.stopPropagation();
    const modal = document.getElementById('ztMushafVerseModal');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  };

  function ensureMushafModalDom() {
    if (!document.getElementById('ztMushafVerseModal')) {
      const modalDiv = document.createElement('div');
      modalDiv.id = 'ztMushafVerseModal';
      modalDiv.className = 'zt-modal-backdrop';
      modalDiv.setAttribute('onclick', 'closeMushafVerseModal(event)');
      modalDiv.innerHTML = 
        '<div class="zt-modal-card mushaf-verse-popup" onclick="event.stopPropagation()">' +
          '<button class="zt-modal-close" onclick="closeMushafVerseModal(event)" title="Tutup Modal">&times;</button>' +
          '<div id="ztMushafVerseContent"></div>' +
        '</div>';
      document.body.appendChild(modalDiv);
    }
  }

  function highlightSampleWord(fullText, sampleWord) {
    const normTarget = normalizeArabic(sampleWord);
    if (!normTarget) return fullText;

    const words = fullText.split(' ');
    return words.map(w => {
      if (normalizeArabic(w).includes(normTarget)) {
        return '<mark class="mushaf-hl-word">' + w + '</mark>';
      }
      return w;
    }).join(' ');
  }

  function renderMushafVerseModal(sampleWord, primaryAyah, otherMatches, totalCount) {
    const content = document.getElementById('ztMushafVerseContent');
    if (!content) return;

    if (!primaryAyah) {
      content.innerHTML = 
        '<div style="text-align:center; padding:30px 15px;">' +
          '<div style="font-size:2.2rem; margin-bottom:10px;">📖</div>' +
          '<h3 style="margin:0 0 8px 0; color:#0f172a; font-size:1.15rem;">Contoh Belum Ditemukan di Korpus</h3>' +
          '<p style="color:#64748b; font-size:0.9rem; margin-bottom:16px;">Lafaz <strong>' + sampleWord + '</strong> tidak ditemukan secara langsung di teks ayat.</p>' +
          '<button class="btn-copy-verse" onclick="window.currentQuranSearch.searchQuery = \'' + escapeJsString(sampleWord) + '\'; openGlobalQuranSearch(); closeMushafVerseModal();" style="padding:8px 16px;">' +
            '🔍 Cari Manual di Papan Tuts Hijaiyah' +
          '</button>' +
        '</div>';
      return;
    }

    const hlPrimaryText = highlightSampleWord(primaryAyah.t, sampleWord);

    let otherHtml = '';
    if (otherMatches && otherMatches.length > 0) {
      const otherCards = otherMatches.map(m => 
        '<div class="mushaf-other-item" style="padding:10px 12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; margin-bottom:8px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.78rem; font-weight:700; color:#0369a1; margin-bottom:6px;">' +
            '<span>📍 QS. ' + m.sn + ' (' + m.sna + ') : ' + m.a + '</span>' +
            '<button class="btn-copy-verse" onclick="copyVerseText(\'' + escapeJsString(m.t) + '\', \'QS. ' + m.sn + ': ' + m.a + '\')" style="font-size:0.72rem; padding:2px 8px;">📋 Salin</button>' +
          '</div>' +
          '<div style="font-family:var(--mushaf-font); font-size:1.25rem; line-height:1.9; direction:rtl; text-align:right; color:#1e293b;">' +
            highlightSampleWord(m.t, sampleWord) + ' <span class="quran-verse-num" style="font-size:0.9rem;">﴿' + m.a + '﴾</span>' +
          '</div>' +
        '</div>'
      ).join('');

      otherHtml = 
        '<div style="margin-top:16px;">' +
          '<div style="font-size:0.82rem; font-weight:700; color:#475569; margin-bottom:8px; display:flex; align-items:center; gap:6px;">' +
            '<span>✨</span> Pilihan Ayat Lainnya yang Memuat Lafaz Ini:' +
          '</div>' +
          otherCards +
        '</div>';
    }

    content.innerHTML = 
      '<div class="mushaf-verse-banner">' +
        '<div>' +
          '<span style="font-size:0.74rem; font-weight:700; text-transform:uppercase; color:#0284c7; letter-spacing:0.5px; display:block;">' +
            '📖 Rasm \'Utsmani Madinah' +
          '</span>' +
          '<h3 style="margin:2px 0 0 0; font-size:1.15rem; color:#0f172a;">Kutipan Ayat Al-Qur\'an</h3>' +
        '</div>' +
        '<div class="mushaf-verse-word-badge">' +
          '<span>Lafaz Contoh:</span> <strong style="font-family:var(--mushaf-font); font-size:1.3rem; margin-right:4px;">' + sampleWord + '</strong>' +
        '</div>' +
      '</div>' +

      '<!-- KARTU AYAT UTAMA -->' +
      '<div class="mushaf-primary-box">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">' +
          '<div style="font-weight:700; font-size:0.92rem; color:#0f3d5c; display:flex; align-items:center; gap:6px;">' +
            '<span>📍</span> <span>QS. ' + primaryAyah.sn + ' (سُورَةُ ' + primaryAyah.sna + ')</span> — <span style="color:#0284c7;">Ayat ' + primaryAyah.a + '</span>' +
          '</div>' +
          '<button class="btn-copy-verse" onclick="copyVerseText(\'' + escapeJsString(primaryAyah.t) + '\', \'QS. ' + primaryAyah.sn + ': ' + primaryAyah.a + '\')" title="Salin Teks Ayat Lengkap">' +
            '📋 Salin Ayat' +
          '</button>' +
        '</div>' +
        '<div class="mushaf-verse-text-lg">' +
          hlPrimaryText + ' <span class="quran-verse-num" style="font-size:1.3rem;">﴿' + primaryAyah.a + '﴾</span>' +
        '</div>' +
        '<div style="font-size:0.8rem; color:#64748b; margin-top:10px; display:flex; align-items:center; gap:6px;">' +
          '<span>💡</span> <span>Kata yang disorot kuning di atas adalah penerapan kaidah tajwid yang sedang dipelajari.</span>' +
        '</div>' +
      '</div>' +

      otherHtml +

      '<!-- TOMBOL KE PENCARIAN 30 JUZ -->' +
      '<div style="margin-top:18px; text-align:center;">' +
        '<button class="btn-nav-letter" onclick="closeMushafVerseModal(); searchQuranByLetter(\'' + escapeJsString(sampleWord) + '\');" style="padding:10px 18px; font-weight:700; background:#f0f9ff; border:1.5px solid #0284c7; color:#0284c7; border-radius:10px; cursor:pointer; width:100%;">' +
          '🔍 Telusuri Seluruh Mushaf 30 Juz (' + totalCount.toLocaleString('id-ID') + ' Ayat Ditemukan) & Papan Tuts ➔' +
        '</button>' +
      '</div>';
  }

})();
