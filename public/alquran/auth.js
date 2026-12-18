// ═══════════════════════════════════════════════════════
// auth.js — Manajemen UI login/logout
// ═══════════════════════════════════════════════════════

import { loginWithGoogle, logout, onAuthChange, syncFromCloud, syncToCloud }
    from './firebase.js';

// State user global
window.currentUser = null;

// Pantau perubahan status login
onAuthChange(async (user) => {
    window.currentUser = user;

    if (user) {
        // User login — sync data dari cloud
        await syncFromCloud();
        _updateAuthUI(user);
        console.log('Login sebagai:', user.displayName);
    } else {
        _updateAuthUI(null);
    }

    // Dispatch event agar halaman lain bisa bereaksi
    document.dispatchEvent(new CustomEvent('authStateChanged', { detail: { user } }));
});

// Update tampilan UI berdasarkan status login
function _updateAuthUI(user) {
    const loginBtn  = document.getElementById('btnLogin');
    const logoutBtn = document.getElementById('btnLogout');
    const userInfo  = document.getElementById('userInfo');
    const userName  = document.getElementById('userName');
    const userEmail = document.getElementById('userEmail');
    const userPhoto = document.getElementById('userPhoto');

    if (user) {
        if (loginBtn)  loginBtn.style.display  = 'none';
        if (logoutBtn) logoutBtn.style.display = 'flex';
        if (userInfo)  userInfo.style.display  = 'flex';
        if (userName)  userName.textContent    = user.displayName || user.email;
        if (userEmail) userEmail.textContent   = user.email || '';
        if (userPhoto) {
            userPhoto.src = user.photoURL || '';
            userPhoto.style.display = user.photoURL ? 'block' : 'none';
        }
        // Update avatar di settings
        const avatar = document.querySelector('.settings-user-avatar');
        if (avatar && user.photoURL) {
            avatar.innerHTML = `<img src="${user.photoURL}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
        }
    } else {
        if (loginBtn)  loginBtn.style.display  = 'flex';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (userInfo)  userInfo.style.display  = 'none';
        if (userName)  userName.textContent    = 'Login dengan Google';
        if (userEmail) userEmail.textContent   = 'Tap untuk masuk';
    }
}

// Bind tombol login
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnLogin')?.addEventListener('click', async () => {
        try {
            const user = await loginWithGoogle();
            // Setelah login, sync data lokal ke cloud
            await syncToCloud();
            showToast(`Selamat datang, ${user.displayName}!`);
        } catch (e) {
            showToast('Login gagal: ' + e.message, 'error');
        }
    });

    document.getElementById('btnLogout')?.addEventListener('click', async () => {
        await logout();
        showToast('Berhasil logout');
    });
});

function showToast(msg, type = 'success') {
    const div = document.createElement('div');
    div.className = `alert alert-${type === 'error' ? 'danger' : 'success'} position-fixed top-0 end-0 m-3`;
    div.style.cssText = 'z-index:9999; min-width:220px;';
    div.textContent = msg;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 3000);
}
