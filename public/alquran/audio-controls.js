// Helper debug (aman jika tidak ada fungsi debug global)
function _ctrlDebug(info) {
    if (typeof debug === 'function') debug(info);
}

// Fungsi untuk membuat kontrol audio
function createAudioControls(container) {
    if (!container) return;

    const qaris = window.availableQaris || [];

    const controls = document.createElement('div');
    controls.className = 'audio-controls';
    controls.innerHTML = `
        <!-- MOBILE: satu baris minimalis -->
        <div class="audio-mini-bar">
            <button class="audio-mini-btn prev-verse" title="Sebelumnya">
                <i class="fas fa-step-backward"></i>
            </button>
            <button id="playPauseBtn" class="audio-mini-play" title="Putar/Jeda">
                <i class="fas fa-play"></i>
            </button>
            <button class="audio-mini-btn next-verse" title="Berikutnya">
                <i class="fas fa-step-forward"></i>
            </button>
            <div class="audio-mini-info">
                <span id="currentVersePlaying" class="audio-mini-title">Pilih ayat</span>
                <span class="qari-name audio-mini-qari"></span>
            </div>
            <button class="audio-mini-btn audio-expand-btn" title="Pengaturan Audio">
                <i class="fas fa-sliders-h"></i>
            </button>
        </div>

        <!-- Progress bar tipis -->
        <div class="audio-mini-progress">
            <div id="audioProgress" class="audio-mini-progress-fill"></div>
        </div>

        <!-- Panel lanjutan (tersembunyi default) -->
        <div class="audio-expanded-panel" style="display:none;">
            <div class="audio-expanded-inner">
                <div class="audio-exp-row">
                    <select class="audio-exp-select" id="qariSelect" title="Qari">
                        ${qaris.map(q => `<option value="${q.id}">${q.name}</option>`).join('')}
                    </select>
                    <select class="audio-exp-select-sm" id="speedSelect" title="Kecepatan">
                        <option value="0.75">0.75x</option>
                        <option value="1" selected>1x</option>
                        <option value="1.25">1.25x</option>
                        <option value="1.5">1.5x</option>
                        <option value="2">2x</option>
                    </select>
                    <div class="audio-exp-vol">
                        <i class="fas fa-volume-up"></i>
                        <input type="range" id="volumeRange" min="0" max="1" step="0.1" value="1">
                    </div>
                    <button class="audio-exp-repeat repeat-toggle" title="Repeat">
                        <i class="fas fa-redo"></i>
                    </button>
                </div>
            </div>
        </div>
    `;

    container.appendChild(controls);
    _setupAudioControlEvents(controls);

    // Set qari dari pengaturan tersimpan
    try {
        const settings = window.mushafSettings?.loadSettings();
        if (settings?.selectedQari) {
            const sel = controls.querySelector('#qariSelect');
            if (sel) sel.value = settings.selectedQari;
        }
    } catch (e) {}
}

// Setup event listeners untuk kontrol audio
function _setupAudioControlEvents(controls) {
    const player = window.audioPlayer;
    if (!player) return;

    const playPauseBtn  = controls.querySelector('#playPauseBtn');
    const prevBtn       = controls.querySelector('.prev-verse');
    const nextBtn       = controls.querySelector('.next-verse');
    const expandBtn     = controls.querySelector('.audio-expand-btn');
    const expandPanel   = controls.querySelector('.audio-expanded-panel');
    const qariSelect    = controls.querySelector('#qariSelect');
    const speedSelect   = controls.querySelector('#speedSelect');
    const volumeRange   = controls.querySelector('#volumeRange');
    const repeatToggle  = controls.querySelector('.repeat-toggle');

    if (playPauseBtn) {
        playPauseBtn.addEventListener('click', () => {
            if (player.isPlaying) player.pause();
            else player.resume();
        });
    }

    if (prevBtn) prevBtn.addEventListener('click', () => player.previous());
    if (nextBtn) nextBtn.addEventListener('click', () => player.next());

    // Toggle panel lanjutan
    if (expandBtn && expandPanel) {
        expandBtn.addEventListener('click', () => {
            const isHidden = expandPanel.style.display === 'none' || expandPanel.style.display === '';
            expandPanel.style.display = isHidden ? 'block' : 'none';
            // Highlight tombol saat panel terbuka
            expandBtn.style.background = isHidden ? 'rgba(26,107,60,0.3)' : '';
            expandBtn.style.borderColor = isHidden ? 'rgba(26,107,60,0.5)' : '';
            expandBtn.style.color = isHidden ? '#4ade80' : '';
        });
    }

    if (qariSelect) {
        qariSelect.addEventListener('change', e => player.setQari(e.target.value));
    }

    if (speedSelect) {
        speedSelect.addEventListener('change', e => player.setPlaybackSpeed(parseFloat(e.target.value)));
    }

    if (volumeRange) {
        volumeRange.addEventListener('input', e => player.setVolume(parseFloat(e.target.value)));
    }

    if (repeatToggle) {
        let repeatOn = false;
        repeatToggle.addEventListener('click', () => {
            repeatOn = !repeatOn;
            repeatToggle.classList.toggle('active', repeatOn);
            if (player.setRepeatMode) player.setRepeatMode(repeatOn ? 'single' : 'none', 1);
        });
    }

    // Sync UI dari events
    document.addEventListener('audioPlayer:play', (e) => {
        if (playPauseBtn) playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
        if (e.detail?.data) _updateCurrentVerseUI(controls, e.detail.data);
        // Show container
        const c = document.getElementById('audioPlayerContainer');
        if (c) c.style.display = '';
    });

    document.addEventListener('audioPlayer:pause', () => {
        if (playPauseBtn) playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    });

    document.addEventListener('audioPlayer:ended', () => {
        if (playPauseBtn) playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    });

    // Progress bar update
    document.addEventListener('audioPlayer:timeupdate', (e) => {
        const fill = controls.querySelector('#audioProgress');
        if (fill && e.detail?.progress !== undefined) {
            fill.style.width = e.detail.progress + '%';
        }
    });
}

// Update tampilan ayat yang sedang diputar
function _updateCurrentVerseUI(controls, verseData) {
    if (!verseData) return;
    const player = window.audioPlayer;
    const currentVerseEl = controls.querySelector('.current-verse') || document.getElementById('currentVersePlaying');
    const qariNameEl = controls.querySelector('.qari-name');

    if (currentVerseEl) {
        currentVerseEl.textContent = verseData.name || `Surah ${verseData.surahId}:${verseData.verseNumber}`;
    }
    if (qariNameEl && player) {
        const qariName = player.currentQari?.name || '';
        // Singkat nama qari
        qariNameEl.textContent = qariName.split(' ').slice(0, 3).join(' ');
    }
}

// Export
window.createAudioControls = createAudioControls;
