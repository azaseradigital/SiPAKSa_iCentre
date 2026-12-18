/**
 * Script untuk audit penggunaan Firebase listeners
 * Identifikasi semua onValue yang bisa dioptimasi
 * 
 * Jalankan dengan: node scripts/audit-firebase-listeners.js
 */

const fs = require('fs');
const path = require('path');

// Konfigurasi
const SRC_DIR = path.join(__dirname, '../src');
const OUTPUT_FILE = path.join(__dirname, '../FIREBASE_LISTENERS_AUDIT.md');

// Pattern yang dicari
const PATTERNS = {
  onValue: /onValue\s*\(/g,
  get: /\bget\s*\(/g,
  query: /query\s*\(/g,
  limitToFirst: /limitToFirst\s*\(/g,
  orderByChild: /orderByChild\s*\(/g
};

// Hasil audit
const results = {
  files: [],
  summary: {
    totalFiles: 0,
    filesWithOnValue: 0,
    totalOnValueUsage: 0,
    totalGetUsage: 0,
    totalQueryUsage: 0,
    filesNeedingOptimization: []
  }
};

/**
 * Scan file untuk pattern
 */
function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const relativePath = path.relative(SRC_DIR, filePath);
  
  const fileResult = {
    path: relativePath,
    onValueCount: 0,
    getCount: 0,
    queryCount: 0,
    limitToFirstCount: 0,
    orderByChildCount: 0,
    onValueLocations: [],
    needsOptimization: false,
    priority: 'low'
  };

  // Count onValue usage
  let match;
  const lines = content.split('\n');
  const onValueRegex = /onValue\s*\(/g;
  
  while ((match = onValueRegex.exec(content)) !== null) {
    fileResult.onValueCount++;
    
    // Find line number
    const lineNumber = content.substring(0, match.index).split('\n').length;
    const lineContent = lines[lineNumber - 1]?.trim() || '';
    
    fileResult.onValueLocations.push({
      line: lineNumber,
      code: lineContent
    });
  }
  
  // Count other patterns
  fileResult.getCount = (content.match(PATTERNS.get) || []).length;
  fileResult.queryCount = (content.match(PATTERNS.query) || []).length;
  fileResult.limitToFirstCount = (content.match(PATTERNS.limitToFirst) || []).length;
  fileResult.orderByChildCount = (content.match(PATTERNS.orderByChild) || []).length;
  
  // Determine if needs optimization
  if (fileResult.onValueCount > 0) {
    fileResult.needsOptimization = true;
    
    // Tentukan priority
    if (fileResult.onValueCount >= 5) {
      fileResult.priority = 'high';
    } else if (fileResult.onValueCount >= 3) {
      fileResult.priority = 'medium';
    } else {
      fileResult.priority = 'low';
    }
    
    // Check if already has some optimization
    const hasOptimization = fileResult.limitToFirstCount > 0 || fileResult.queryCount > 0;
    if (hasOptimization) {
      fileResult.priority = fileResult.priority === 'high' ? 'medium' : 'low';
    }
  }
  
  return fileResult;
}

/**
 * Scan directory secara rekursif
 */
function scanDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      // Skip node_modules, dist, build, dll
      if (['node_modules', 'dist', 'build', '.git'].includes(entry.name)) {
        continue;
      }
      scanDirectory(fullPath);
    } else if (entry.isFile()) {
      // Only process .ts, .tsx, .js, .jsx files
      if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        results.summary.totalFiles++;
        const fileResult = scanFile(fullPath);
        
        if (fileResult.onValueCount > 0 || fileResult.getCount > 0) {
          results.files.push(fileResult);
          
          if (fileResult.onValueCount > 0) {
            results.summary.filesWithOnValue++;
            results.summary.totalOnValueUsage += fileResult.onValueCount;
          }
          
          if (fileResult.needsOptimization) {
            results.summary.filesNeedingOptimization.push(fileResult);
          }
        }
        
        results.summary.totalGetUsage += fileResult.getCount;
        results.summary.totalQueryUsage += fileResult.queryCount;
      }
    }
  }
}

/**
 * Generate markdown report
 */
function generateReport() {
  const lines = [];
  
  lines.push('# Firebase Listeners Audit Report');
  lines.push('');
  lines.push(`**Generated**: ${new Date().toISOString()}`);
  lines.push('');
  
  // Summary
  lines.push('## 📊 Summary');
  lines.push('');
  lines.push(`- **Total Files Scanned**: ${results.summary.totalFiles}`);
  lines.push(`- **Files with onValue**: ${results.summary.filesWithOnValue}`);
  lines.push(`- **Total onValue Usage**: ${results.summary.totalOnValueUsage} ⚠️`);
  lines.push(`- **Total get Usage**: ${results.summary.totalGetUsage} ✅`);
  lines.push(`- **Total query Usage**: ${results.summary.totalQueryUsage} ✅`);
  lines.push('');
  
  // Priority breakdown
  const highPriority = results.summary.filesNeedingOptimization.filter(f => f.priority === 'high');
  const mediumPriority = results.summary.filesNeedingOptimization.filter(f => f.priority === 'medium');
  const lowPriority = results.summary.filesNeedingOptimization.filter(f => f.priority === 'low');
  
  lines.push('### Priority Breakdown');
  lines.push('');
  lines.push(`- 🔴 **High Priority** (5+ onValue): ${highPriority.length} files`);
  lines.push(`- 🟡 **Medium Priority** (3-4 onValue): ${mediumPriority.length} files`);
  lines.push(`- 🟢 **Low Priority** (1-2 onValue): ${lowPriority.length} files`);
  lines.push('');
  
  // Estimated impact
  const estimatedBandwidthPerListener = 0.5; // MB per day per listener
  const estimatedDailyBandwidth = results.summary.totalOnValueUsage * estimatedBandwidthPerListener;
  const estimatedMonthlyCost = (estimatedDailyBandwidth * 30) * 500; // Rp 500/MB rough estimate
  
  lines.push('### 💰 Estimated Impact');
  lines.push('');
  lines.push(`- **Estimated Daily Bandwidth**: ~${estimatedDailyBandwidth.toFixed(2)} MB`);
  lines.push(`- **Estimated Monthly Bandwidth**: ~${(estimatedDailyBandwidth * 30).toFixed(2)} MB`);
  lines.push(`- **Estimated Monthly Cost**: ~Rp ${estimatedMonthlyCost.toLocaleString('id-ID')}`);
  lines.push('');
  lines.push('*Note: Actual costs may vary based on data size and user activity*');
  lines.push('');
  
  // High Priority Files
  if (highPriority.length > 0) {
    lines.push('## 🔴 High Priority Files (Need Immediate Optimization)');
    lines.push('');
    
    highPriority.sort((a, b) => b.onValueCount - a.onValueCount);
    
    for (const file of highPriority) {
      lines.push(`### ${file.path}`);
      lines.push('');
      lines.push(`- **onValue Count**: ${file.onValueCount} ⚠️`);
      lines.push(`- **get Count**: ${file.getCount}`);
      lines.push(`- **Has Query Optimization**: ${file.queryCount > 0 ? 'Yes ✅' : 'No ❌'}`);
      lines.push(`- **Has Pagination**: ${file.limitToFirstCount > 0 ? 'Yes ✅' : 'No ❌'}`);
      lines.push('');
      
      lines.push('**onValue Locations:**');
      for (const loc of file.onValueLocations) {
        lines.push(`- Line ${loc.line}: \`${loc.code.substring(0, 80)}...\``);
      }
      lines.push('');
      
      lines.push('**Recommended Actions:**');
      lines.push('1. Evaluate if real-time updates are truly needed');
      lines.push('2. If not real-time: Replace `onValue` with `get`');
      lines.push('3. If real-time needed: Add throttling/debouncing');
      lines.push('4. Implement caching for frequently accessed data');
      if (file.limitToFirstCount === 0) {
        lines.push('5. Add pagination with `limitToFirst` for large datasets');
      }
      if (file.queryCount === 0) {
        lines.push('6. Add server-side filtering with `query` and `orderByChild`');
      }
      lines.push('');
    }
  }
  
  // Medium Priority Files
  if (mediumPriority.length > 0) {
    lines.push('## 🟡 Medium Priority Files');
    lines.push('');
    
    mediumPriority.sort((a, b) => b.onValueCount - a.onValueCount);
    
    for (const file of mediumPriority) {
      lines.push(`### ${file.path}`);
      lines.push(`- onValue: ${file.onValueCount}, get: ${file.getCount}, query: ${file.queryCount}, pagination: ${file.limitToFirstCount > 0 ? 'Yes' : 'No'}`);
      lines.push('');
    }
  }
  
  // Low Priority Files
  if (lowPriority.length > 0) {
    lines.push('## 🟢 Low Priority Files');
    lines.push('');
    
    lowPriority.sort((a, b) => b.onValueCount - a.onValueCount);
    
    for (const file of lowPriority) {
      lines.push(`- **${file.path}**: onValue: ${file.onValueCount}, get: ${file.getCount}`);
    }
    lines.push('');
  }
  
  // Optimization Guidelines
  lines.push('## 📋 Optimization Guidelines');
  lines.push('');
  lines.push('### When to use `onValue` (Real-time):');
  lines.push('- ✅ Live attendance/check-in systems');
  lines.push('- ✅ Chat/messaging features');
  lines.push('- ✅ Real-time dashboard/monitoring');
  lines.push('- ✅ Collaborative features (multiple users editing)');
  lines.push('');
  lines.push('### When to use `get` (One-time):');
  lines.push('- ✅ Settings/configuration');
  lines.push('- ✅ Static data (curriculum, schedules)');
  lines.push('- ✅ Historical data (reports, archives)');
  lines.push('- ✅ User profiles');
  lines.push('- ✅ Student/teacher databases');
  lines.push('');
  lines.push('### Optimization Techniques:');
  lines.push('1. **Caching**: Store frequently accessed data in memory');
  lines.push('2. **Pagination**: Use `limitToFirst` for large lists');
  lines.push('3. **Filtering**: Use `query` + `orderByChild` + `equalTo` for server-side filtering');
  lines.push('4. **Throttling**: Limit update frequency for real-time listeners');
  lines.push('5. **Lazy Loading**: Only fetch data when component is visible');
  lines.push('');
  
  // Next Steps
  lines.push('## 🚀 Next Steps');
  lines.push('');
  lines.push('1. Start with **High Priority** files');
  lines.push('2. Use the new optimization utilities:');
  lines.push('   - `useFirebaseGet` for one-time reads with caching');
  lines.push('   - `useFirebaseQuery` for filtered queries');
  lines.push('   - `useFirebaseRealtime` for throttled real-time updates');
  lines.push('3. Test each optimized file thoroughly');
  lines.push('4. Monitor Firebase usage in console after changes');
  lines.push('5. Re-run this audit after optimization to track progress');
  lines.push('');
  
  // Command to re-run
  lines.push('---');
  lines.push('');
  lines.push('**Re-run audit**: `node scripts/audit-firebase-listeners.js`');
  lines.push('');
  
  return lines.join('\n');
}

// Main execution
console.log('🔍 Starting Firebase Listeners Audit...\n');
console.log(`Scanning directory: ${SRC_DIR}\n`);

scanDirectory(SRC_DIR);

console.log('📊 Scan Results:');
console.log(`- Total files scanned: ${results.summary.totalFiles}`);
console.log(`- Files with onValue: ${results.summary.filesWithOnValue}`);
console.log(`- Total onValue usage: ${results.summary.totalOnValueUsage} ⚠️`);
console.log(`- Total get usage: ${results.summary.totalGetUsage} ✅`);
console.log(`- Files needing optimization: ${results.summary.filesNeedingOptimization.length}`);
console.log('');

// Generate and save report
const report = generateReport();
fs.writeFileSync(OUTPUT_FILE, report, 'utf-8');

console.log(`✅ Audit report saved to: ${path.relative(process.cwd(), OUTPUT_FILE)}`);
console.log('');
console.log('🔥 Priority Summary:');
console.log(`- High Priority: ${results.summary.filesNeedingOptimization.filter(f => f.priority === 'high').length} files`);
console.log(`- Medium Priority: ${results.summary.filesNeedingOptimization.filter(f => f.priority === 'medium').length} files`);
console.log(`- Low Priority: ${results.summary.filesNeedingOptimization.filter(f => f.priority === 'low').length} files`);
console.log('');
console.log('👉 Review the report for detailed optimization recommendations.');
