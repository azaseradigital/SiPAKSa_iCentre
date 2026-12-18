/**
 * Global Sidebar Navigation
 * Include this script in any page to get a consistent navigation sidebar.
 * Usage: <script src="global-sidebar.js"></script>
 * 
 * The sidebar will auto-detect the current page and highlight it.
 * On mobile: shows as a hamburger menu overlay.
 * On desktop: shows as a slim icon sidebar on the left.
 */

(function() {
    'use strict';

    const CURRENT_PAGE = window.location.pathname.split('/').pop() || 'dashboard.html';
    const PAGE_BASE = CURRENT_PAGE.replace('.html', '');

    const MENU_ITEMS = [
        { id: 'dashboard', icon: 'fas fa-home', label: 'Dashboard', href: '/dashboard' },
        { id: 'divider0' },
        { id: 'exam', icon: 'fas fa-play-circle', label: 'Mulai Ujian', href: '/bank-soal' },
        { id: 'results', icon: 'fas fa-clipboard-list', label: 'Hasil Ujian', href: '/hasil-ujian' },
        { id: 'divider1' },
        { id: 'certificates', icon: 'fas fa-certificate', label: 'Sertifikat', href: '/certificates' },
        { id: 'ijazah', icon: 'fas fa-scroll', label: 'Ijazah', href: '/ijazah tahfizh/ijazah.html', adminOnly: true },
        { id: 'raport', icon: 'fas fa-file-alt', label: 'Raport', href: '/dashboard' },
        { id: 'divider2' },
        { id: 'students', icon: 'fas fa-users', label: 'Data Santri', href: '/students' },
        { id: 'master', icon: 'fas fa-database', label: 'Master', href: '/students-master.html', adminOnly: true },
        { id: 'packages', icon: 'fas fa-book-open', label: 'Paket Soal', href: '/bank-soal' },
        { id: 'kurikulum', icon: 'fas fa-book', label: 'Kurikulum', href: '/curriculum' },
        { id: 'alquran', icon: 'fas fa-quran', label: 'Al-Quran', href: "/alquran/alquran.html" },
        { id: 'divider3' },
        { id: 'admin', icon: 'fas fa-cog', label: 'Admin', href: '/admin-panel', adminOnly: true },
        { id: 'halaqah', icon: 'fas fa-users-cog', label: 'Kelola Halaqah', href: '/halaqah', adminOnly: true },
        { id: 'kalkulator', icon: 'fas fa-calculator', label: 'Kalkulator Kurikulum', href: '/curriculum', adminOnly: true },
        { id: 'settings', icon: 'fas fa-sliders-h', label: 'Pengaturan Sistem', href: '/admin-panel', adminOnly: true },
        { id: 'laporan', icon: 'fas fa-chart-bar', label: 'Laporan', href: '/admin-panel', adminOnly: true },
        { id: 'syncnama', icon: 'fas fa-sync-alt', label: 'Sync Nama', href: '/sync-tahfidz', adminOnly: true },
        { id: 'syncnisn', icon: 'fas fa-id-card', label: 'Sync NISN', href: '/sync-tahfidz', adminOnly: true },
        { id: 'syncmootabaah', icon: 'fas fa-cloud-download-alt', label: 'Sync Mootabaah', href: 'https://mootabaah.pages.dev/', adminOnly: true },
        { id: 'divider4' },
        { id: 'logout', icon: 'fas fa-sign-out-alt', label: 'Keluar', href: '/login', isLogout: true }
    ];

    function isActive(item) {
        if (!item.href) return false;
        const path = window.location.pathname;
        if (item.href.startsWith('/')) {
            return path === item.href || path.endsWith(item.href);
        } else {
            return CURRENT_PAGE === item.href || path.includes('/' + item.href);
        }
    }

    function injectStyles() {
        if (document.getElementById('global-sidebar-styles')) return;
        const style = document.createElement('style');
        style.id = 'global-sidebar-styles';
        style.textContent = `
/* Global Sidebar - Slim icon bar on desktop, overlay on mobile */
.gs-sidebar {
    position: fixed; top: 0; left: 0; height: 100vh; width: 60px;
    background: linear-gradient(180deg, #1e1b4b 0%, #312e81 100%);
    display: flex; flex-direction: column; align-items: center;
    padding: 10px 0 8px; z-index: 9000; transition: width 0.3s ease;
    box-shadow: 2px 0 12px rgba(0,0,0,0.15);
}
.gs-sidebar.expanded { width: 200px; align-items: flex-start; }
.gs-sidebar .gs-logo {
    width: 36px; height: 36px; border-radius: 8px;
    background: rgba(255,255,255,0.15); display: flex;
    align-items: center; justify-content: center; margin-bottom: 6px;
    cursor: pointer; flex-shrink: 0;
}
.gs-sidebar.expanded .gs-logo { margin-left: 10px; }
.gs-sidebar .gs-logo i { color: #a5b4fc; font-size: 16px; }
.gs-sidebar .gs-toggle {
    width: 28px; height: 28px; border-radius: 6px; border: none;
    background: rgba(255,255,255,0.1); color: #a5b4fc; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 8px; font-size: 12px; transition: all 0.2s;
}
.gs-sidebar.expanded .gs-toggle { margin-left: 10px; }
.gs-sidebar .gs-toggle:hover { background: rgba(255,255,255,0.2); }
.gs-nav {
    flex: 1; width: 100%; overflow-y: auto; display: flex;
    flex-direction: column; gap: 1px; padding: 0 6px;
    scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.2) transparent;
}
.gs-nav::-webkit-scrollbar { width: 4px; }
.gs-nav::-webkit-scrollbar-track { background: transparent; }
.gs-nav::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; }
.gs-nav::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.35); }
.gs-sidebar.expanded .gs-nav { padding: 0 8px; }
.gs-item {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 10px; border-radius: 6px; color: #ffffff;
    text-decoration: none; font-size: 12.5px; font-weight: 500;
    transition: all 0.15s; cursor: pointer; border: none;
    background: transparent; width: 100%; text-align: left;
    flex-shrink: 0;
}
.gs-item i { font-size: 15px; width: 18px; text-align: center; flex-shrink: 0; color: #e0e7ff; }
.gs-item span { display: none; white-space: nowrap; }
.gs-sidebar.expanded .gs-item span { display: inline; }
.gs-item:hover { background: rgba(255,255,255,0.12); color: #fff; }
.gs-item.active { background: rgba(99,102,241,0.45); color: #fff; }
.gs-item.active i { color: #c7d2fe; }
.gs-item.gs-logout { color: #fca5a5; }
.gs-item.gs-logout:hover { background: rgba(239,68,68,0.2); color: #fecaca; }
.gs-item.gs-admin-item { color: #ffffff !important; }
.gs-item.gs-admin-item i { color: #e0e7ff !important; }
.gs-item.gs-admin-item span { color: #ffffff !important; }
.gs-divider { height: 1px; background: rgba(255,255,255,0.08); margin: 4px 6px; flex-shrink: 0; }
.gs-sidebar.expanded .gs-divider { margin: 4px 8px; }
.gs-footer { padding: 6px 6px 4px; border-top: 1px solid rgba(255,255,255,0.1); flex-shrink: 0; }
.gs-sidebar.expanded .gs-footer { padding: 6px 8px 4px; }

/* Offset main content */
body.has-gs-sidebar { margin-left: 60px !important; }
body.has-gs-sidebar.gs-expanded { margin-left: 200px !important; }

/* Fix fixed-position headers to respect sidebar */
body.has-gs-sidebar .dashboard-header { left: 60px !important; }
body.has-gs-sidebar.gs-expanded .dashboard-header { left: 200px !important; }

/* Mobile */
@media (max-width: 768px) {
    .gs-sidebar {
        width: 260px; transform: translateX(-100%);
        transition: transform 0.3s ease;
        height: 100vh; height: 100dvh;
    }
    .gs-sidebar.expanded { width: 260px; }
    .gs-sidebar.mobile-open { transform: translateX(0); }
    .gs-sidebar .gs-item span { display: inline; }
    .gs-sidebar .gs-toggle { display: none; }
    body.has-gs-sidebar { margin-left: 0 !important; }
    body.has-gs-sidebar.gs-expanded { margin-left: 0 !important; }
    body.has-gs-sidebar .dashboard-header { left: 0 !important; padding-left: 60px !important; }
    body.has-gs-sidebar.gs-expanded .dashboard-header { left: 0 !important; padding-left: 60px !important; }
    .gs-mobile-btn {
        position: fixed; top: 12px; left: 12px; z-index: 8999;
        width: 40px; height: 40px; border-radius: 10px;
        background: linear-gradient(135deg, #1e1b4b, #312e81);
        border: none; color: #fff; font-size: 18px; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }
    .gs-overlay {
        display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.4);
        z-index: 8998;
    }
    .gs-overlay.show { display: block; }
}
@media (min-width: 769px) {
    .gs-mobile-btn { display: none !important; }
    .gs-overlay { display: none !important; }
}

/* Don't show on pages that have their own sidebar */
body.no-gs-sidebar .gs-sidebar,
body.no-gs-sidebar .gs-mobile-btn,
body.no-gs-sidebar .gs-overlay { display: none !important; }
body.no-gs-sidebar { margin-left: 0 !important; }

/* On mobile for dashboard: show hamburger, hide bottom-nav */
@media (max-width: 768px) {
    body.has-bottom-nav .bottom-nav { display: none !important; }
    /* Fix mobile layout - more compact */
    body.has-gs-sidebar .back-button { display: none !important; }
    body.has-gs-sidebar .header { padding-left: 55px !important; }
    body.has-gs-sidebar .page-title h1 { font-size: 1.5rem !important; }
    body.has-gs-sidebar .container { padding: 0 10px !important; margin-top: 10px !important; }
    body.has-gs-sidebar .table-container { padding: 12px !important; border-radius: 12px !important; }
    body.has-gs-sidebar .table-header { margin-bottom: 12px !important; }
    body.has-gs-sidebar .table-title { font-size: 1.1rem !important; }
    body.has-gs-sidebar .table-controls {
        display: grid !important; grid-template-columns: 1fr 1fr !important;
        gap: 6px !important; width: 100% !important;
    }
    body.has-gs-sidebar .table-controls .search-box { grid-column: 1 / -1; }
    body.has-gs-sidebar .table-controls .search-input { width: 100% !important; padding: 10px 14px 10px 36px !important; font-size: 13px !important; }
    body.has-gs-sidebar .table-controls .filter-select { padding: 8px 10px !important; font-size: 12px !important; border-radius: 8px !important; }
    body.has-gs-sidebar .table-controls .refresh-btn,
    body.has-gs-sidebar .table-controls button {
        padding: 8px 12px !important; font-size: 11px !important; border-radius: 8px !important;
        gap: 4px !important; white-space: nowrap !important;
    }
    body.has-gs-sidebar .stats-cards { grid-template-columns: repeat(2, 1fr) !important; gap: 8px !important; margin-bottom: 12px !important; }
    body.has-gs-sidebar .stat-card { padding: 12px !important; border-radius: 12px !important; }
    body.has-gs-sidebar .stat-number { font-size: 1.3rem !important; }
    body.has-gs-sidebar .stat-label { font-size: 0.7rem !important; }
    body.has-gs-sidebar .stat-icon { font-size: 1.5rem !important; margin-bottom: 6px !important; }
}

/* Raport page cleanup - hide redundant nav, compact layout */
body.has-gs-sidebar .back-link { display: none !important; }
body.has-gs-sidebar a[href*="dashboard"].back-link { display: none !important; }
body.has-gs-sidebar a[href*="kurikulum"].btn-info { display: none !important; }
body.has-gs-sidebar a[href*="results"].btn-primary { display: none !important; }

/* Force hide dashboard menu cards when sidebar is active */
body.has-gs-sidebar .dashboard-menu { display: none !important; }
body.has-gs-sidebar .logout-section { display: none !important; }

/* Hide edit/delete elements for non-admin (until gs-is-admin class is added) */
body.has-gs-sidebar:not(.gs-is-admin) .btn-delete,
body.has-gs-sidebar:not(.gs-is-admin) .btn-edit,
body.has-gs-sidebar:not(.gs-is-admin) .delete-selected-btn,
body.has-gs-sidebar:not(.gs-is-admin) .action-buttons,
body.has-gs-sidebar:not(.gs-is-admin) #deleteSelectedBtn,
body.has-gs-sidebar:not(.gs-is-admin) #deleteAllBtn,
body.has-gs-sidebar:not(.gs-is-admin) #deleteHafalanBtn,
body.has-gs-sidebar:not(.gs-is-admin) #deleteTajwidBtn,
body.has-gs-sidebar:not(.gs-is-admin) #deleteSuratPilihanBtn,
body.has-gs-sidebar:not(.gs-is-admin) .select-all-checkbox,
body.has-gs-sidebar:not(.gs-is-admin) .row-checkbox,
body.has-gs-sidebar:not(.gs-is-admin) .row-checkbox-tajwid,
body.has-gs-sidebar:not(.gs-is-admin) .row-checkbox-surat,
body.has-gs-sidebar:not(.gs-is-admin) .card-checkbox,
body.has-gs-sidebar:not(.gs-is-admin) #selectAllHafalanWrap,
body.has-gs-sidebar:not(.gs-is-admin) .delete-col-header { display: none !important; }
`;
        document.head.appendChild(style);
    }

    function injectSidebar() {
        if (document.getElementById('gs-sidebar')) return;

        // Don't inject if inside an iframe
        if (window.self !== window.top) return;

        // Don't inject sidebar visual on pages that already have their own full sidebar (results.html)
        if (CURRENT_PAGE === 'results.html' || PAGE_BASE === 'results') {
            document.body.classList.add('no-gs-sidebar');
            // Still inject styles for CSS-based access control (hide edit/delete for non-admin)
            injectStyles();
            document.body.classList.add('has-gs-sidebar');
            checkAdminForSidebar();
            return;
        }

        injectStyles();
        document.body.classList.add('has-gs-sidebar');
        document.body.classList.add('gs-expanded');

        // Sidebar element
        const sidebar = document.createElement('aside');
        sidebar.id = 'gs-sidebar';
        sidebar.className = 'gs-sidebar expanded';

        // Expose custom logout function globally
        window.handleLogoutClick = function(event) {
            if (event) event.preventDefault();
            if (confirm('Yakin ingin keluar?')) {
                if (window.firebase) {
                    firebase.auth().signOut().then(() => {
                        window.location.href = '/login';
                    }).catch(err => {
                        console.error('Logout error:', err);
                        window.location.href = '/login';
                    });
                } else {
                    window.location.href = '/login';
                }
            }
        };

        // Separate logout from nav items
        let logoutHtml = '';
        let mainNavHtml = '';
        MENU_ITEMS.forEach(item => {
            if (item.id.startsWith('divider')) {
                if (!item.id.includes('4')) mainNavHtml += '<div class="gs-divider"></div>';
                return;
            }
            if (item.isLogout) {
                logoutHtml = `<a class="gs-item gs-logout" href="#" onclick="handleLogoutClick(event)" title="${item.label}"><i class="${item.icon}"></i><span>${item.label}</span></a>`;
                return;
            }
            const activeClass = isActive(item) ? ' active' : '';
            const adminClass = item.adminOnly ? ' gs-admin-item' : '';
            const adminStyle = item.adminOnly ? ' style="display:none"' : '';
            mainNavHtml += `<a class="gs-item${activeClass}${adminClass}" href="${item.href}" ${adminStyle} title="${item.label}"><i class="${item.icon}"></i><span>${item.label}</span></a>`;
        });

        sidebar.innerHTML = `
            <div class="gs-logo" onclick="window.location.href='/dashboard'" title="Dashboard">
                <i class="fas fa-book-quran"></i>
            </div>
            <button class="gs-toggle" onclick="toggleGsSidebar()" title="Expand/Collapse">
                <i class="fas fa-chevron-left" id="gs-toggle-icon"></i>
            </button>
            <nav class="gs-nav">${mainNavHtml}</nav>
            <div class="gs-footer">${logoutHtml}</div>
        `;
        document.body.prepend(sidebar);

        // Mobile button
        const mobileBtn = document.createElement('button');
        mobileBtn.className = 'gs-mobile-btn';
        mobileBtn.onclick = openGsSidebar;
        mobileBtn.innerHTML = '<i class="fas fa-bars"></i>';
        document.body.appendChild(mobileBtn);

        // Mobile overlay
        const overlay = document.createElement('div');
        overlay.className = 'gs-overlay';
        overlay.id = 'gs-overlay';
        overlay.onclick = closeGsSidebar;
        document.body.appendChild(overlay);
    }

    // Toggle expanded/collapsed (desktop)
    window.toggleGsSidebar = function() {
        const sb = document.getElementById('gs-sidebar');
        const icon = document.getElementById('gs-toggle-icon');
        sb.classList.toggle('expanded');
        document.body.classList.toggle('gs-expanded');
        if (sb.classList.contains('expanded')) {
            icon.className = 'fas fa-chevron-left';
        } else {
            icon.className = 'fas fa-chevron-right';
        }
    };

    // Mobile open/close
    window.openGsSidebar = function() {
        document.getElementById('gs-sidebar').classList.add('mobile-open');
        document.getElementById('gs-overlay').classList.add('show');
    };
    window.closeGsSidebar = function() {
        document.getElementById('gs-sidebar').classList.remove('mobile-open');
        document.getElementById('gs-overlay').classList.remove('show');
    };

    // Init on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectSidebar);
    } else {
        injectSidebar();
    }

    // On dashboard: hide card menu, only show stats
    function hideDashboardCards() {
        if (CURRENT_PAGE !== 'dashboard.html') return;
        const menuEl = document.querySelector('.dashboard-menu');
        if (menuEl) {
            menuEl.style.cssText = 'display:none !important';
        }
        const logoutSection = document.querySelector('.logout-section');
        if (logoutSection) logoutSection.style.cssText = 'display:none !important';
        // Also hide bottom-nav on desktop for dashboard
        const bottomNav = document.querySelector('.bottom-nav');
        if (bottomNav && window.innerWidth > 768) bottomNav.style.display = 'none';
    }

    // Show admin sidebar items based on role (called by external auth systems)
    window.showGsAdminItems = function() {
        document.querySelectorAll('.gs-admin-item').forEach(el => {
            el.style.display = 'flex';
            el.style.color = '#ffffff';
        });
        // Mark body as admin for CSS-based access control
        document.body.classList.add('gs-is-admin');
    };

    // Auto-detect admin role after a delay (wait for auth systems)
    function checkAdminForSidebar() {
        const tryShow = () => {
            // Check Firebase Auth & Database if available
            if (window.firebase && firebase.apps.length > 0) {
                const user = firebase.auth().currentUser;
                if (user) {
                    const email = user.email || '';
                    const db = firebase.database();
                    db.ref(`users/${user.uid}`).once('value').then(snap => {
                        let role = '';
                        if (snap.exists()) {
                            role = snap.val().role || '';
                        }
                        if (role) {
                            if (['super_admin', 'admin', 'admin_lembaga'].includes(role)) {
                                window.showGsAdminItems();
                            }
                        } else {
                            db.ref(`admin_users/${user.uid}`).once('value').then(adminSnap => {
                                if (adminSnap.exists()) {
                                    role = adminSnap.val().role || '';
                                }
                                if (['super_admin', 'admin', 'admin_lembaga'].includes(role) || email === 'ponpesic.attauhid@gmail.com') {
                                    window.showGsAdminItems();
                                }
                            });
                        }
                    }).catch(err => {
                        console.warn('Sidebar admin check error:', err);
                    });
                    return true;
                }
            }

            // Fallback: check localStorage
            const cachedRole = localStorage.getItem('userRole') || '';
            if (['super_admin', 'admin', 'admin_lembaga'].includes(cachedRole)) {
                window.showGsAdminItems();
                return true;
            }
            return false;
        };

        // Listen for Firebase Auth changes if Firebase is loaded
        if (window.firebase) {
            firebase.auth().onAuthStateChanged(user => {
                if (user) {
                    tryShow();
                }
            });
        }

        // Try multiple times
        setTimeout(tryShow, 500);
        setTimeout(tryShow, 1500);
        setTimeout(tryShow, 3000);
        setTimeout(tryShow, 5000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', hideDashboardCards);
        document.addEventListener('DOMContentLoaded', checkAdminForSidebar);
    } else {
        hideDashboardCards();
        checkAdminForSidebar();
    }

    // Re-hide dashboard cards periodically (in case other scripts show them)
    if (CURRENT_PAGE === 'dashboard.html') {
        setTimeout(hideDashboardCards, 1000);
        setTimeout(hideDashboardCards, 3000);
        setTimeout(hideDashboardCards, 5000);
    }
})();
