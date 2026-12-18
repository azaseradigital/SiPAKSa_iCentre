#!/usr/bin/env node

/**
 * Download Mushaf Images
 * 
 * Usage:
 *   node download-images.js [start] [end]
 * 
 * Examples:
 *   node download-images.js          # Download all (1-604)
 *   node download-images.js 1 10     # Download page 1-10
 *   node download-images.js 1 1      # Download page 1 only
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const SOURCES = [
    'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc',
    'https://raw.githubusercontent.com/QuranHub/quran-pages-images/main/kfgqpc',
];

const OUTPUT_DIR = path.join(__dirname, 'data', 'images');

// Parse arguments
const args = process.argv.slice(2);
const startPage = parseInt(args[0]) || 1;
const endPage = parseInt(args[1]) || 604;

console.log(`📥 Downloading Mushaf Images (Page ${startPage}-${endPage})`);
console.log(`📁 Output: ${OUTPUT_DIR}\n`);

// Create output directory
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log('✓ Created output directory\n');
}

// Download function
function downloadImage(url, outputPath) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(outputPath);
        
        https.get(url, (response) => {
            if (response.statusCode === 200) {
                response.pipe(file);
                file.on('finish', () => {
                    file.close();
                    resolve();
                });
            } else {
                fs.unlink(outputPath, () => {});
                reject(new Error(`HTTP ${response.statusCode}`));
            }
        }).on('error', (err) => {
            fs.unlink(outputPath, () => {});
            reject(err);
        });
    });
}

// Download with retry
async function downloadWithRetry(pageNum, maxRetries = 3) {
    const outputPath = path.join(OUTPUT_DIR, `${pageNum}.png`);
    
    // Skip if already exists
    if (fs.existsSync(outputPath)) {
        console.log(`⏭️  Page ${pageNum}: Already exists`);
        return true;
    }
    
    for (let i = 0; i < maxRetries; i++) {
        for (const source of SOURCES) {
            const url = `${source}/${pageNum}.png`;
            
            try {
                await downloadImage(url, outputPath);
                console.log(`✅ Page ${pageNum}: Downloaded from ${source.split('/').pop()}`);
                return true;
            } catch(err) {
                if (i === maxRetries - 1 && source === SOURCES[SOURCES.length - 1]) {
                    console.error(`❌ Page ${pageNum}: Failed after ${maxRetries} retries`);
                    return false;
                }
            }
        }
    }
    
    return false;
}

// Main download loop
async function downloadAll() {
    let success = 0;
    let failed = 0;
    
    for (let page = startPage; page <= endPage; page++) {
        const result = await downloadWithRetry(page);
        if (result) success++;
        else failed++;
        
        // Progress
        const progress = ((page - startPage + 1) / (endPage - startPage + 1) * 100).toFixed(1);
        process.stdout.write(`\r📊 Progress: ${progress}% (${success} success, ${failed} failed)`);
    }
    
    console.log('\n\n✅ Download complete!');
    console.log(`   Success: ${success}`);
    console.log(`   Failed: ${failed}`);
    console.log(`   Total: ${success + failed}`);
    
    if (failed > 0) {
        console.log('\n⚠️  Some downloads failed. You can:');
        console.log('   1. Run the script again (it will skip existing files)');
        console.log('   2. Download failed pages manually');
        console.log('   3. Check your internet connection');
    }
}

// Run
downloadAll().catch(err => {
    console.error('\n❌ Error:', err.message);
    process.exit(1);
});
