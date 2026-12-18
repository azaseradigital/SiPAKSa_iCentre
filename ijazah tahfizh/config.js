// Configuration file for the application
const CONFIG = {
    SUPABASE: {
        URL: 'https://bjwnoanlegvmntcsqqfj.supabase.co',
        ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqd25vYW5sZWd2bW50Y3NxcWZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgwMzMyNzcsImV4cCI6MjA3MzYwOTI3N30.WFZ8uv23YxR1RHnC1BFJMTPEBjCmJYAIw8SwKBwvrZs',
        // SERVICE_ROLE_KEY for development - NEVER use in production!
        SERVICE_ROLE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqd25vYW5sZWd2bW50Y3NxcWZqIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODAzMzI3NywiZXhwIjoyMDczNjA5Mjc3fQ.D6y820us1052uKxIufXrnsM0HBjLE7mLa6uyJl8yIZo'
    },
    FIREBASE: {
        apiKey: "AIzaSyBen3fbdb2bXkW17YQJG92xA8_LACkShcM",
        authDomain: "icentre-attauhid.firebaseapp.com",
        databaseURL: "https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app/",
        projectId: "icentre-attauhid",
        storageBucket: "icentre-attauhid.firebasestorage.app",
        messagingSenderId: "830687096074",
        appId: "1:830687096074:web:728f435af14e3ba5f69ef3",
        measurementId: "G-C6WR7X056V"
    },
    APP: {
        NAME: 'Ujian Tahfidz PONPES IC AT TAUHID',
        VERSION: '1.0.0',
        ENV: 'production' // Change to 'production' for deployment
    }
};

// Make config available globally
window.CONFIG = CONFIG;

// Set flag to indicate config is loaded
window.CONFIG_LOADED = true;

// Debug log to confirm config is loaded
console.log('🔧 CONFIG loaded successfully:', CONFIG);
console.log('🔧 Supabase URL:', CONFIG.SUPABASE.URL);

// Dispatch event to notify other components that config is ready
setTimeout(() => {
    window.dispatchEvent(new CustomEvent('configLoaded', {
        detail: { config: CONFIG }
    }));
    console.log('📡 Config loaded event dispatched');
}, 100);
console.log('🔧 Supabase ANON_KEY:', CONFIG.SUPABASE.ANON_KEY ? '✅ Present' : '❌ Missing');

// Dispatch custom event to notify other scripts
if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('configLoaded', { detail: CONFIG }));
}