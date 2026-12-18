// Daftar Qari — ID sesuai endpoint /resources/recitations Quran.com API v4
window.availableQaris = [
    { id: 7,  name: "Mishari Rashid al-Afasy"      },
    { id: 3,  name: "Abdur-Rahman as-Sudais"        },
    { id: 5,  name: "Hani ar-Rifai"                 },
    { id: 4,  name: "Abu Bakr al-Shatri"            },
    { id: 2,  name: "AbdulBaset AbdulSamad (Murattal)" },
    { id: 1,  name: "AbdulBaset AbdulSamad (Mujawwad)" },
    { id: 6,  name: "Mahmoud Khalil Al-Husary"      },
    { id: 10, name: "Saud ash-Shuraym"              },
    { id: 11, name: "Mohamed al-Tablawi"            }
];

const availableQaris = window.availableQaris;
const AUDIO_BASE_URL = 'https://verses.quran.foundation/';

// Helper debug global (aman jika tidak ada)
function _audioDebug(info) {
    if (typeof debug === 'function') debug(info);
    else console.log('[AudioPlayer]', info);
}

class AudioPlayer {
    constructor() {
        this.audio = new Audio();
        this.currentQari = availableQaris[0];
        this.playlist = [];
        this.currentTrack = 0;
        this.isPlaying = false;
        this.repeat = false;
        this.repeatMode = 'none'; // 'none', 'single', 'range'
        this.repeatCount = 1;
        this.speed = 1.0;
        this.volume = 1.0;
        this.retryCount = 0;
        this.maxRetries = 1;  // max 1 retry saja
        this.lastError = null;

        // Muat pengaturan tersimpan
        try {
            const settings = window.mushafSettings?.loadSettings();
            if (settings?.selectedQari) {
                const savedQari = availableQaris.find(q => q.id === parseInt(settings.selectedQari));
                if (savedQari) this.currentQari = savedQari;
            }
        } catch (e) {
            console.error('Error loading audio settings:', e);
        }

        this._setupEventListeners();
    }

    _setupEventListeners() {
        this.audio.addEventListener('ended', () => {
            if (this.repeatMode === 'single') {
                this.audio.currentTime = 0;
                this.audio.play().catch(console.error);
            } else if (this.currentTrack < this.playlist.length - 1) {
                // Masih ada ayat di playlist — lanjut
                this.currentTrack++;
                this.playTrack(this.currentTrack);
            } else {
                // Playlist habis — coba muat halaman berikutnya
                this._loadNextPage();
            }
        });

        this.audio.addEventListener('error', async (e) => {
            console.error('Audio error:', e);
            if (this.retryCount < this.maxRetries) {
                this.retryCount++;
                console.log(`Retry attempt ${this.retryCount}`);
                setTimeout(() => this.playTrack(this.currentTrack), 1500);
            } else {
                this.handleError('Gagal memutar audio. Periksa koneksi internet atau coba qari lain.');
                this.retryCount = 0;
            }
        });

        this.audio.addEventListener('timeupdate', () => {
            if (!this.audio.duration) return;
            const progress = (this.audio.currentTime / this.audio.duration) * 100;
            
            // Update UI langsung jika ada
            const progressBar = document.getElementById('audioProgress');
            if (progressBar) progressBar.style.width = `${progress}%`;

            // Dispatch event untuk kontrol lain
            document.dispatchEvent(new CustomEvent('audioPlayer:timeupdate', {
                detail: { 
                    progress,
                    currentTime: this.audio.currentTime,
                    duration: this.audio.duration
                }
            }));
        });

        this.audio.addEventListener('loadstart', () => this._updateLoadingState(true));
        this.audio.addEventListener('canplay', () => {
            this._updateLoadingState(false);
            this.retryCount = 0;
        });
    }

    _updateLoadingState(isLoading) {
        const btn = document.getElementById('playPauseBtn');
        if (!btn) return;
        if (isLoading) {
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            btn.disabled = true;
        } else {
            btn.innerHTML = this.isPlaying ? '<i class="fas fa-pause"></i>' : '<i class="fas fa-play"></i>';
            btn.disabled = false;
        }
    }

    clearQueue() {
        this.stop();
        this.playlist = [];
        this.currentTrack = 0;
        this.updateUI();
    }

    addToQueue(track) {
        this.playlist.push(track);
        this.updateUI();
    }

    async playVerse(surahId, verseNumber, surahName = '') {
        const sId = parseInt(surahId);
        const vNum = parseInt(verseNumber);

        // Jika ini adalah track yang sama dengan yang sedang aktif
        if (this.playlist[this.currentTrack]) {
            const cur = this.playlist[this.currentTrack];
            if (cur.surahId === sId && cur.verseNumber === vNum) {
                if (this.audio.src) {
                    if (this.isPlaying) this.pause();
                    else await this._play();
                    return;
                }
            }
        }

        // Cari di playlist
        const existingIdx = this.playlist.findIndex(
            t => t.surahId === sId && t.verseNumber === vNum
        );
        
        if (existingIdx >= 0) {
            await this.playTrack(existingIdx);
            return;
        }

        // Jika tidak ada di playlist, buat playlist baru
        this.clearQueue();
        this.addToQueue({
            surahId: sId,
            verseNumber: vNum,
            name: surahName || `Surah ${sId}:${vNum}`
        });
        await this.playTrack(0);
    }

    async playTrack(index) {
        if (index < 0 || index >= this.playlist.length) return;

        try {
            this.currentTrack = index;
            const track = this.playlist[index];
            const verseKey = `${track.surahId}:${track.verseNumber}`;

            _audioDebug({ event: 'Fetching audio', verseKey, qari: this.currentQari.name });

            // Ambil URL audio dari Quran.com API
            const apiUrl = `https://api.quran.com/api/v4/recitations/${this.currentQari.id}/by_ayah/${verseKey}`;
            const response = await fetch(apiUrl, { headers: { 'Accept': 'application/json' } });
            if (!response.ok) throw new Error(`API error: ${response.status}`);
            const data = await response.json();

            if (!data.audio_files || data.audio_files.length === 0) {
                throw new Error('Tidak ada file audio ditemukan');
            }

            const file = data.audio_files[0];
            const audioUrl = file.url.startsWith('http') ? file.url : `${AUDIO_BASE_URL}${file.url}`;

            _audioDebug({ event: 'Playing', url: audioUrl });

            // Penting: hentikan audio lama dulu
            this.audio.pause();
            this.audio.src = audioUrl;
            this.audio.load(); // Pastikan load ulang
            this.audio.playbackRate = this.speed;
            this.audio.volume = this.volume;

            // Update info UI
            const currentVersePlaying = document.getElementById('currentVersePlaying');
            if (currentVersePlaying) currentVersePlaying.textContent = track.name;
            const qariNameEl = document.querySelector('.qari-name');
            if (qariNameEl) qariNameEl.textContent = this.currentQari.name;

            await this._play();
            this.updateUI();

        } catch (error) {
            console.error('Error playing track:', error);
            if (this.retryCount < this.maxRetries) {
                this.retryCount++;
                setTimeout(() => this.playTrack(this.currentTrack), 1500);
            } else {
                this.handleError('Gagal memutar audio. Pastikan koneksi internet stabil.');
                this.retryCount = 0;
            }
        }
    }

    async _play() {
        try {
            const promise = this.audio.play();
            if (promise !== undefined) {
                await promise;
            }
            this.isPlaying = true;
            this.updateUI();
            document.dispatchEvent(new CustomEvent('audioPlayer:play', {
                detail: { data: this.playlist[this.currentTrack] }
            }));
        } catch (error) {
            console.error('Play error:', error);
            // Jika gagal play (misal autoplay blocked), tetap update state UI
            this.isPlaying = false;
            this.updateUI();
            throw error;
        }
    }

    // Alias publik
    async play() { return this._play(); }

    // Muat halaman mushaf berikutnya dan lanjutkan putar
    async _loadNextPage() {
        // Cari halaman terakhir dari track terakhir di playlist
        const lastTrack = this.playlist[this.playlist.length - 1];
        if (!lastTrack) {
            this.stop();
            document.dispatchEvent(new CustomEvent('audioPlayer:ended'));
            return;
        }

        // Cari nomor halaman ayat terakhir
        const verseKey = `${lastTrack.surahId}:${lastTrack.verseNumber}`;
        try {
            const res = await fetch(
                `https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=page_number`,
                { headers: { 'Accept': 'application/json' } }
            );
            if (!res.ok) throw new Error('Failed');
            const data = await res.json();
            const currentPage = data.verse?.page_number;
            if (!currentPage || currentPage >= 604) {
                // Sudah halaman terakhir
                this.stop();
                document.dispatchEvent(new CustomEvent('audioPlayer:ended'));
                return;
            }

            const nextPage = currentPage + 1;

            // Fetch ayat halaman berikutnya
            const pageRes = await fetch(
                `https://api.quran.com/api/v4/verses/by_page/${nextPage}` +
                `?fields=verse_key,verse_number,chapter_id&per_page=50`,
                { headers: { 'Accept': 'application/json' } }
            );
            if (!pageRes.ok) throw new Error('Failed');
            const pageData = await pageRes.json();

            if (!pageData.verses?.length) {
                this.stop();
                document.dispatchEvent(new CustomEvent('audioPlayer:ended'));
                return;
            }

            // Tambahkan ayat halaman berikutnya ke playlist
            const startIdx = this.playlist.length;
            pageData.verses.forEach(v => {
                const chId = v.chapter_id || parseInt(v.verse_key.split(':')[0]);
                this.playlist.push({
                    surahId: chId,
                    verseNumber: v.verse_number,
                    name: `Surah ${chId} - Ayat ${v.verse_number}`
                });
            });

            // Dispatch event agar halaman di UI ikut pindah
            document.dispatchEvent(new CustomEvent('audioPlayer:nextPage', {
                detail: { page: nextPage }
            }));

            // Lanjutkan putar dari ayat pertama halaman baru
            this.currentTrack = startIdx;
            await this.playTrack(this.currentTrack);

        } catch (e) {
            console.error('Error loading next page for audio:', e);
            this.stop();
            document.dispatchEvent(new CustomEvent('audioPlayer:ended'));
        }
    }
    pause() {
        this.audio.pause();
        this.isPlaying = false;
        this.updateUI();
        document.dispatchEvent(new CustomEvent('audioPlayer:pause'));
    }

    async resume() {
        if (this.audio.src) {
            await this._play();
        } else if (this.playlist.length > 0) {
            await this.playTrack(this.currentTrack);
        }
    }

    stop() {
        if (this.isPlaying) { // Hanya pause jika sedang bermain
            this.audio.pause();
        }
        this.audio.currentTime = 0;
        this.isPlaying = false;
        this.updateUI();
    }

    next() {
        if (this.currentTrack < this.playlist.length - 1) {
            this.currentTrack++;
            this.playTrack(this.currentTrack);
        }
    }

    previous() {
        if (this.currentTrack > 0) {
            this.currentTrack--;
            this.playTrack(this.currentTrack);
        }
    }

    setPlaybackSpeed(speed) {
        this.speed = parseFloat(speed);
        this.audio.playbackRate = this.speed;
    }

    setVolume(vol) {
        this.volume = parseFloat(vol);
        this.audio.volume = this.volume;
    }

    setQari(qariId) {
        const qari = availableQaris.find(q => q.id === parseInt(qariId));
        if (qari) {
            this.currentQari = qari;
            if (window.mushafSettings) window.mushafSettings.setQari(qariId);
            if (this.isPlaying) this.playTrack(this.currentTrack);
        }
    }

    setRepeatMode(mode, count) {
        this.repeatMode = mode;
        this.repeatCount = parseInt(count) || 1;
        this.repeat = (mode === 'single');
    }

    updateUI() {
        const playPauseBtn = document.getElementById('playPauseBtn');
        if (playPauseBtn) {
            playPauseBtn.innerHTML = this.isPlaying
                ? '<i class="fas fa-pause"></i>'
                : '<i class="fas fa-play"></i>';
        }

        const currentVersePlaying = document.getElementById('currentVersePlaying');
        if (currentVersePlaying && this.playlist[this.currentTrack]) {
            currentVersePlaying.textContent = this.playlist[this.currentTrack].name;
        }

        // Tampilkan/sembunyikan audio player container
        const container = document.getElementById('audioPlayerContainer');
        if (container) {
            container.style.display = this.playlist.length > 0 ? 'block' : 'none';
        }
    }

    handleError(message) {
        console.error('AudioPlayer error:', message);
        const errorContainer = document.getElementById('errorContainer');
        if (errorContainer) {
            errorContainer.textContent = message;
            errorContainer.style.display = 'block';
            setTimeout(() => { errorContainer.style.display = 'none'; }, 5000);
        }
    }
}

// Buat instance global
const audioPlayer = new AudioPlayer();
window.audioPlayer = audioPlayer;
window.getAvailableQaris = () => availableQaris;

// Bind tombol play/pause global jika ada
document.addEventListener('DOMContentLoaded', () => {
    const playPauseBtn = document.getElementById('playPauseBtn');
    if (playPauseBtn) {
        playPauseBtn.addEventListener('click', () => {
            if (audioPlayer.isPlaying) audioPlayer.pause();
            else audioPlayer.resume();
        });
    }
});
