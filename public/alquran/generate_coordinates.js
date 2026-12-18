const fs = require('fs');
const path = require('path');
const https = require('https');

const TOTAL_PAGES = 604;
const OUTPUT_DIR = path.join(__dirname, 'data', 'ayat');

// Create directory if it doesn't exist
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

console.log('Generating fallback coordinates for ' + TOTAL_PAGES + ' pages...');

async function fetchPageVerses(pageNum) {
    return new Promise((resolve, reject) => {
        https.get(`https://api.quran.com/api/v4/verses/by_page/${pageNum}?language=id&fields=verse_key,verse_number,chapter_id&per_page=50`, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', reject);
    });
}

async function generate() {
    for (let i = 1; i <= TOTAL_PAGES; i++) {
        try {
            const apiData = await fetchPageVerses(i);
            
            if (apiData && apiData.verses) {
                const versesPerPage = apiData.verses.length;
                const containerHeight = 800; // Approximate mushaf page height
                const verseHeight = containerHeight / versesPerPage;
                
                const ayahsData = apiData.verses.map((v, idx) => ({
                    surah: v.chapter_id,
                    ayah: v.verse_number,
                    verse_key: v.verse_key,
                    // Simple vertical layout covering full width
                    x: 50,
                    y: 50 + (idx * verseHeight),
                    w: 400,
                    h: verseHeight - 5
                }));
                
                fs.writeFileSync(
                    path.join(OUTPUT_DIR, `${i}.json`), 
                    JSON.stringify(ayahsData, null, 2)
                );
                
                if (i % 50 === 0) {
                    console.log(`Generated ${i}/${TOTAL_PAGES} pages`);
                }
            } else {
                console.warn(`No verses found for page ${i}`);
            }
        } catch (e) {
            console.error(`Error generating page ${i}:`, e.message);
        }
    }
    console.log('Done!');
}

generate();
