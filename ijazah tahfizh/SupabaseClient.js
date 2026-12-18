// Prevent redefinition if already loaded
if (typeof SupabaseClient !== 'undefined') {
    console.log('SupabaseClient already defined, skipping redefinition');
} else {

class SupabaseClient {
    constructor() {
        // Implement singleton pattern to prevent multiple instances
        if (SupabaseClient.instance) {
            return SupabaseClient.instance;
        }
        
        this.supabase = null;
        this.configListener = null;
        this.initRetryCount = 0;
        this.maxInitRetries = 20;
        this.init();
        
        // Store the instance
        SupabaseClient.instance = this;
    }

    init() {
        // If already initialized, don't reinitialize
        if (this.supabase) {
            console.log('Supabase client already initialized, reusing existing instance');
            return;
        }

        // Check if Supabase library is loaded
        if (typeof supabase === 'undefined') {
            this.initRetryCount++;
            if (this.initRetryCount >= this.maxInitRetries) {
                console.error('❌ SupabaseClient initialization failed: Supabase library not loaded after max retries');
                console.error('🔍 Make sure Supabase CDN script is included before SupabaseClient.js');
                return;
            }
            console.log(`⏳ Supabase library not yet loaded, waiting... (attempt ${this.initRetryCount}/${this.maxInitRetries})`);
            
            // Retry after a delay
            setTimeout(() => {
                console.log('🔄 Retrying SupabaseClient initialization (waiting for Supabase library)...');
                this.init();
            }, 200);
            return;
        }

        // Wait for CONFIG to be available
        if (!window.CONFIG || !window.CONFIG_LOADED) {
            this.initRetryCount++;
            if (this.initRetryCount >= this.maxInitRetries) {
                console.error('❌ SupabaseClient initialization failed: CONFIG not loaded after max retries');
                console.error('🔍 Debug info:', {
                    hasWindow: typeof window !== 'undefined',
                    hasConfig: !!window.CONFIG,
                    configLoaded: !!window.CONFIG_LOADED,
                    configKeys: window.CONFIG ? Object.keys(window.CONFIG) : 'no CONFIG'
                });
                return;
            }
            console.log(`⏳ CONFIG not yet loaded, waiting... (attempt ${this.initRetryCount}/${this.maxInitRetries})`);
            console.log('🔍 Debug info:', {
                hasWindow: typeof window !== 'undefined',
                hasConfig: !!window.CONFIG,
                configLoaded: !!window.CONFIG_LOADED
            });
            
            // Listen for config loaded event
            if (!this.configListener) {
                this.configListener = () => {
                    console.log('📡 Config loaded event received, initializing SupabaseClient...');
                    this.init();
                };
                window.addEventListener('configLoaded', this.configListener, { once: true });
            }
            
            // Also try again after a delay as fallback
            setTimeout(() => {
                console.log('🔄 Fallback: Retrying SupabaseClient initialization...');
                this.init();
            }, 500);
            return;
        }

        // Get credentials from config
        const supabaseUrl = window.CONFIG?.SUPABASE?.URL;
        const supabaseAnonKey = window.CONFIG?.SUPABASE?.ANON_KEY;

        console.log('🔍 SupabaseClient initializing with URL:', supabaseUrl ? '✅ Present' : '❌ Missing');
        console.log('🔍 SupabaseClient initializing with Key:', supabaseAnonKey ? '✅ Present' : '❌ Missing');

        if (!supabaseUrl || !supabaseAnonKey) {
            console.error('❌ Supabase URL or Anon Key is missing. Please check config.js file.');
            console.error('❌ window.CONFIG:', window.CONFIG);
            return;
        }

        // Supabase library check already done above, proceed to create client
        try {
            this.supabase = supabase.createClient(supabaseUrl, supabaseAnonKey);
            console.log('✅ Supabase client initialized successfully');
            console.log('Supabase client URL:', this.supabase.supabaseUrl);
            console.log('Supabase client key:', this.supabase.supabaseKey ? '✅ Present' : '❌ Missing');
        } catch (error) {
            console.error('❌ Error creating Supabase client:', error);
            this.supabase = null;
        }
    }

    getClient() {
        return this.supabase;
    }
    
    // Static method to get the singleton instance
    static getInstance() {
        if (!SupabaseClient.instance) {
            SupabaseClient.instance = new SupabaseClient();
        }
        return SupabaseClient.instance;
    }
}

// Initialize static instance property
SupabaseClient.instance = null;

// Export for use in other modules
window.SupabaseClient = SupabaseClient;

} // End of redefinition check