// Prevent redefinition if already loaded
if (typeof AuthManager !== 'undefined') {
    console.log('AuthManager already defined, skipping redefinition');
} else {

class AuthManager {
    constructor() {
        this.supabaseClient = SupabaseClient.getInstance();
        this.currentUser = null;
        this.isInitialized = false;
        this.authListener = null;
        this.cachedProfile = null;
        this.profileCacheTime = null;
        this.CACHE_DURATION = 5 * 60 * 1000;
        this.initRetryCount = 0;
        this.maxInitRetries = 20;
        this.hasRedirected = false;
    }

    async init() {
        if (this.isInitialized) {
            console.log('AuthManager already initialized');
            return;
        }

        this.initRetryCount++;
        console.log(`Starting AuthManager initialization... (attempt ${this.initRetryCount}/${this.maxInitRetries})`);
        
        const supabase = this.supabaseClient.getClient();
        if (!supabase) {
            if (this.initRetryCount >= this.maxInitRetries) {
                console.error('❌ AuthManager initialization failed: Max retries reached');
                return;
            }
            console.log('⏳ Supabase client not ready, waiting...');
            setTimeout(() => this.init(), 200);
            return;
        }

        // Listen for auth state changes (only once!)
        if (!this.authListener) {
            console.log('Setting up auth state listener...');
            this.authListener = supabase.auth.onAuthStateChange(async (event, session) => {
                console.log('Auth state changed:', event, session?.user?.email || 'no user');
                this.currentUser = session?.user || null;
                this.clearProfileCache(); // Clear cache on auth state change

                // Skip examiner profile creation due to RLS restrictions
                this.handleAuthStateChange(event, session);
            });
        }

        // Check current session
        try {
            console.log('Checking current session...');
            const { data: { session }, error } = await supabase.auth.getSession();
            if (error) {
                console.error('Error getting session:', error);
            } else {
                console.log('Session found:', session?.user?.email || 'no user');
                this.currentUser = session?.user || null;
            }
        } catch (sessionError) {
            console.error('Error during session check:', sessionError);
        }

        this.isInitialized = true;
        console.log('AuthManager initialization completed. Current user:', this.currentUser?.email || 'none');
    }

    handleAuthStateChange(event, session) {
        switch (event) {
            case 'SIGNED_IN':
                console.log('User signed in:', session.user);
                this.onUserSignedIn(session.user);
                break;
            case 'SIGNED_OUT':
                console.log('User signed out');
                this.onUserSignedOut();
                break;
            case 'TOKEN_REFRESHED':
                console.log('Token refreshed');
                break;
        }
    }

    async signIn(email, password) {
        try {
            console.log('Attempting to sign in with email:', email);
            
            const supabase = this.supabaseClient.getClient();
            if (!supabase) {
                throw new Error('Supabase client not available');
            }

            const { data, error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) {
                console.error('Sign in error:', error);
                throw error;
            }

            console.log('Sign in successful for user:', data.user?.email);
            this.currentUser = data.user;
            
            // Fetch user profile
            await this.fetchUserProfile(data.user.id);
            
            return data;
        } catch (error) {
            console.error('Error in signIn:', error);
            throw error;
        }
    }

    async signOut() {
        try {
            console.log('Attempting to sign out');
            
            const supabase = this.supabaseClient.getClient();
            if (!supabase) {
                throw new Error('Supabase client not available');
            }

            // Check if there's an active session first
            const { data: { session } } = await supabase.auth.getSession();
            
            if (!session) {
                console.log('No active session found, clearing local state and redirecting');
                // Clear local state even if no session
                this.currentUser = null;
                this.cachedProfile = null;
                this.profileCacheTime = null;
                
                // Redirect to login page
                window.location.href = 'login.html';
                return true;
            }

            // Attempt to sign out from Supabase
            const { error } = await supabase.auth.signOut();
            
            if (error) {
                // If error is about missing session, just clear local state
                if (error.message.includes('session missing') || error.message.includes('Auth session missing')) {
                    console.log('Session already cleared on server, clearing local state');
                } else {
                    console.error('Sign out error:', error);
                    throw error;
                }
            }

            console.log('Sign out successful');
            this.currentUser = null;
            this.cachedProfile = null;
            this.profileCacheTime = null;
            
            // Redirect to login page after successful logout
            window.location.href = 'login.html';
            
            return true;
        } catch (error) {
            console.error('Error in signOut:', error);
            
            // Even if there's an error, clear local state and redirect
            this.currentUser = null;
            this.cachedProfile = null;
            this.profileCacheTime = null;
            
            // Still redirect to login page
            window.location.href = 'login.html';
            
            return true;
        }
    }

    async resetPassword(email) {
        try {
            console.log('Attempting to reset password for email:', email);
            
            const supabase = this.supabaseClient.getClient();
            if (!supabase) {
                throw new Error('Supabase client not available');
            }

            const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password.html`
            });

            if (error) {
                console.error('Reset password error:', error);
                throw error;
            }

            console.log('Reset password email sent successfully');
            return data;
        } catch (error) {
            console.error('Error in resetPassword:', error);
            throw error;
        }
    }

    async fetchUserProfile(userId) {
        try {
            const supabase = this.supabaseClient.getClient();
            if (!supabase) {
                throw new Error('Supabase client not available');
            }

            // Pastikan currentUser konsisten - SELALU gunakan session aktif
            const { data: { session }, error: sessionError } = await supabase.auth.getSession();
            if (sessionError || !session?.user) {
                throw new Error('No active session found');
            }

            // Update currentUser dengan session terbaru untuk konsistensi
            this.currentUser = session.user;
            const userEmail = session.user.email; // Email PASTI dari session aktif

            // Check cache first - tapi pastikan email konsisten
            const now = Date.now();
            if (this.cachedProfile && this.profileCacheTime &&
                (now - this.profileCacheTime) < this.CACHE_DURATION &&
                this.cachedProfile.email === userEmail) { // Tambahan check email consistency
                console.log('Returning cached profile with consistent email');
                return this.cachedProfile;
            }

            console.log('Fetching user profile for user ID:', userId, 'Email:', userEmail);

            let profileData;
            let queryError = null;

            // Try multiple query strategies to handle different data scenarios
            try {
                // Strategy 1: Query by user ID (UUID)
                console.log('🔍 Strategy 1: Querying by user ID...');
                const { data: dataById, error: errorById } = await supabase
                    .from('examiners')
                    .select('*')
                    .eq('id', userId)
                    .maybeSingle(); // Use maybeSingle to avoid errors when no record found

                if (!errorById && dataById) {
                    console.log('✅ Found profile by user ID:', dataById);
                    profileData = dataById;
                } else {
                    console.log('⚠️ Strategy 1 failed, trying Strategy 2...', errorById);

                    // Strategy 2: Query by email
                    console.log('🔍 Strategy 2: Querying by email...');
                    const { data: dataByEmail, error: errorByEmail } = await supabase
                        .from('examiners')
                        .select('*')
                        .eq('email', userEmail)
                        .maybeSingle();

                    if (!errorByEmail && dataByEmail) {
                        console.log('✅ Found profile by email:', dataByEmail);
                        profileData = dataByEmail;
                    } else {
                        console.log('⚠️ Strategy 2 failed, trying Strategy 3...', errorByEmail);

                        // Strategy 3: Query all and find match
                        console.log('🔍 Strategy 3: Searching all examiners...');
                        const { data: allExaminers, error: errorAll } = await supabase
                            .from('examiners')
                            .select('*');

                        if (!errorAll && allExaminers && allExaminers.length > 0) {
                            // Find by email
                            const foundByEmail = allExaminers.find(examiner =>
                                examiner.email === userEmail
                            );

                            if (foundByEmail) {
                                console.log('✅ Found profile in all examiners by email:', foundByEmail);
                                profileData = foundByEmail;
                            } else {
                                console.log('⚠️ No matching examiner found in database');
                                queryError = 'No matching examiner found';
                            }
                        } else {
                            console.log('❌ Failed to query examiners table:', errorAll);
                            queryError = errorAll;
                        }
                    }
                }
            } catch (error) {
                console.error('❌ Exception during profile fetching:', error);
                queryError = error;
            }

            // If no profile found, create default profile
            if (!profileData) {
                console.warn('⚠️ No profile found in database, creating default profile');
                console.log('Error details:', queryError);

                // Create default profile based on email pattern
                let detectedLembaga = 'MTA';
                let detectedRole = 'penguji';

                const emailLower = userEmail.toLowerCase();
                if (emailLower.includes('smpita')) {
                    detectedLembaga = 'SMPITA';
                } else if (emailLower.includes('sdita')) {
                    detectedLembaga = 'SDITA';
                } else if (emailLower.includes('smaita')) {
                    detectedLembaga = 'SMAITA';
                } else if (emailLower.endsWith('@ponpes.id') || emailLower === 'ponpesic.attauhid@gmail.com') {
                    detectedLembaga = 'PUSAT';
                    detectedRole = 'super_admin';
                }

                profileData = {
                    id: userId,
                    email: userEmail,
                    nama: userEmail.split('@')[0],
                    role: detectedRole,
                    lembaga: detectedLembaga,
                    is_verified: true
                };

                console.log('🔧 Created default profile:', profileData);
            } else {
                console.log('✅ Using database profile:', profileData);
                // Ensure email consistency
                profileData.email = userEmail;
            }

            // Cache the profile dengan email yang konsisten
            this.cachedProfile = profileData;
            this.profileCacheTime = now;

            return profileData;
        } catch (error) {
            console.error('Error in fetchUserProfile:', error);

            // Fallback - tetap usaha ambil email dari session jika memungkinkan
            let fallbackEmail = '';
            try {
                const supabase = this.supabaseClient.getClient();
                if (supabase) {
                    const { data: { session } } = await supabase.auth.getSession();
                    fallbackEmail = session?.user?.email || this.currentUser?.email || '';
                }
            } catch (fallbackError) {
                fallbackEmail = this.currentUser?.email || '';
            }

            // Return minimal profile dengan email yang konsisten
            return {
                id: userId,
                email: fallbackEmail,
                nama: fallbackEmail.split('@')[0] || 'User',
                role: 'penguji' // default role
            };
        }
    }

    getCurrentUser() {
        return this.currentUser;
    }

    // Method baru untuk mendapatkan email yang konsisten dari session aktif
    async getCurrentUserEmail() {
        try {
            const supabase = this.supabaseClient.getClient();
            if (!supabase) {
                return this.currentUser?.email || '';
            }

            const { data: { session }, error } = await supabase.auth.getSession();
            if (error || !session?.user?.email) {
                return this.currentUser?.email || '';
            }

            // Update currentUser untuk konsistensi
            this.currentUser = session.user;
            return session.user.email;
        } catch (error) {
            console.error('Error getting current user email:', error);
            return this.currentUser?.email || '';
        }
    }

    async getCurrentUserProfile() {
        if (!this.currentUser) {
            return null;
        }
        return await this.fetchUserProfile(this.currentUser.id);
    }

    // Add isAuthenticated method dengan session validation
    async isAuthenticated() {
        // Quick check dari currentUser
        if (!this.currentUser) {
            return false;
        }

        // Validasi session aktual dari Supabase
        try {
            const supabase = this.supabaseClient.getClient();
            if (!supabase) {
                return false;
            }

            const { data: { session }, error } = await supabase.auth.getSession();
            if (error || !session?.user) {
                // Session expired atau tidak valid
                this.currentUser = null;
                this.clearProfileCache();
                return false;
            }

            // Update currentUser dengan session terbaru
            this.currentUser = session.user;
            return true;
        } catch (error) {
            console.error('Error validating authentication:', error);
            return this.currentUser !== null; // Fallback ke quick check
        }
    }

    // Synchronous version untuk backward compatibility
    isAuthenticatedSync() {
        return this.currentUser !== null;
    }

    async isSuperAdmin() {
        try {
            if (!this.currentUser) return false;
            const profile = await this.getCurrentUserProfile();
            return profile?.role === 'super_admin';
        } catch (error) {
            console.error('Error checking super admin status:', error);
            return false;
        }
    }

    async isAdmin() {
        try {
            console.log('AuthManager.isAdmin() called');

            if (!this.currentUser) {
                console.log('AuthManager.isAdmin(): No current user');
                return false;
            }

            const profile = await this.getCurrentUserProfile();
            if (!profile) {
                console.log('AuthManager.isAdmin(): No profile found');
                return false;
            }

            const role = profile.role;
            const userEmail = profile.email || this.currentUser.email;

            console.log('AuthManager.isAdmin() checking:', { userEmail, role, profile });

            // Special case for ponpesic.attauhid@gmail.com - treat as admin regardless of role
            if (userEmail === 'ponpesic.attauhid@gmail.com') {
                console.log('AuthManager: ponpesic.attauhid@gmail.com granted admin access');
                return true;
            }

            const isAdmin = role === 'super_admin' || role === 'admin_lembaga' || role === 'admin';
            console.log('AuthManager.isAdmin() result:', isAdmin);
            return isAdmin;
        } catch (error) {
            console.error('Error checking admin status:', error);
            return false;
        }
    }

    async hasRole(requiredRole) {
        try {
            if (!this.currentUser) {
                return false;
            }
            
            const profile = await this.getCurrentUserProfile();
            if (!profile) {
                return false;
            }
            
            const currentRole = profile.role;
            
            // Super admin can access everything
            if (currentRole === 'super_admin') return true;
            
            // Exact role match
            return currentRole === requiredRole;
        } catch (error) {
            console.error('Error checking role:', error);
            return false;
        }
    }

    async canAccessLembaga(targetLembagaId) {
        try {
            if (!this.currentUser) {
                return false;
            }
            
            const profile = await this.getCurrentUserProfile();
            if (!profile) {
                return false;
            }
            
            const role = profile.role;
            const userLembagaId = profile.lembaga_id;
            
            // Super admin can access all lembaga
            if (role === 'super_admin') return true;
            
            // Admin can access all lembaga
            if (role === 'admin') return true;
            
            // Penguji can access all lembaga (lintas lembaga)
            if (role === 'penguji') return true;
            
            // Guru Halaqah can only access their own lembaga
            if (role === 'guru_halaqah') {
                return userLembagaId === targetLembagaId;
            }
            
            // Admin lembaga can only access their own lembaga
            if (role === 'admin_lembaga') {
                return userLembagaId === targetLembagaId;
            }
            
            return false;
        } catch (error) {
            console.error('Error checking lembaga access:', error);
            return false;
        }
    }

    clearProfileCache() {
        this.cachedProfile = null;
        this.profileCacheTime = null;
    }

    onUserSignedIn(user) {
        console.log('onUserSignedIn called for:', user?.email);

        // Show main app
        const loginContainer = document.getElementById('loginContainer');
        const mainApp = document.getElementById('mainApp');

        if (loginContainer) loginContainer.style.display = 'none';
        if (mainApp) mainApp.style.display = 'block';

        // Update UI with user info
        this.updateUserInfo(user);

        console.log('Auto redirect disabled in onUserSignedIn');
    }

    onUserSignedOut() {
        // Clear user info terlebih dahulu
        this.currentUser = null;
        this.clearProfileCache();
        this.hasRedirected = false;

        // Check apakah ini halaman login atau navigation yang memerlukan redirect
        const currentPath = window.location.pathname;
        const isLoginPage = currentPath.includes('login.html');
        const isNavigationPage = currentPath.includes('dashboard.html');
        const isPageView = currentPath.includes('page-view.html');
        const isPackages = currentPath.includes('packages.html');
        const isExamType = currentPath.includes('exam-type.html');
        const isSelectStudent = currentPath.includes('select-student.html');

        console.log('🔓 onUserSignedOut called from:', currentPath);

        // JANGAN redirect dari halaman ujian - biarkan user menyelesaikan ujian
        if (isPageView || isPackages || isExamType || isSelectStudent) {
            console.log('⚠️ User signed out during exam flow - NOT redirecting to preserve exam state');
            console.log('💡 User can continue exam, but results may not save without re-login');
            return; // Don't redirect, let user continue
        }

        if (isLoginPage) {
            // Jika di halaman login, show login form dan hide main app
            const loginContainer = document.getElementById('loginContainer');
            const mainApp = document.getElementById('mainApp');

            if (loginContainer) loginContainer.style.display = 'block';
            if (mainApp) mainApp.style.display = 'none';
        } else if (isNavigationPage) {
            // Jika di halaman navigation, redirect ke login
            console.log('🔓 User signed out, redirecting to login from navigation');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 1000); // Delay untuk menghindari infinite loop
        } else {
            // Untuk halaman lain, coba show/hide elements jika ada
            const loginContainer = document.getElementById('loginContainer');
            const mainApp = document.getElementById('mainApp');

            if (loginContainer) loginContainer.style.display = 'block';
            if (mainApp) mainApp.style.display = 'none';

            // Jika tidak ada container yang sesuai, redirect ke login
            if (!loginContainer && !mainApp) {
                console.log('🔓 No suitable containers found, redirecting to login');
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 1000);
            }
        }
    }

    updateUserInfo(user) {
        // DISABLED: Let dashboard.html handle user info updates
        // to prevent conflicts with multi-tenant lembaga display
        console.log('📝 AuthManager.updateUserInfo called but disabled - user info handled by GlobalRoleManager');

        // Only update email if no other system is handling it
        const userEmailElement = document.getElementById('userEmail');
        if (userEmailElement && !userEmailElement.textContent) {
            userEmailElement.textContent = user.email;
            console.log('✅ AuthManager set email as fallback');
        }

        // DO NOT update avatar - let GlobalRoleManager handle it
    }

    getLembagaFromEmail(email) {
        // Extract lembaga from email if possible
        // This is a simple implementation - you might want to customize this
        const domain = email.split('@')[1];
        if (domain) {
            return domain.split('.')[0]; // e.g., "lembaga1" from "user@lembaga1.com"
        }
        return 'default';
    }
}

// Create and export singleton instance
const authManager = new AuthManager();
window.AuthManager = authManager;

console.log('AuthManager.js loaded and instance created');

} // End of redefinition check
