const fs = require('fs');
const content = fs.readFileSync('src/pages/HalaqahPage.tsx', 'utf8');
const lines = content.split('\n');

const issues = [];

// Check for truncated/broken lines from earlier edits
lines.forEach((line, i) => {
  const trimmed = line.trim();
  // Look for the cut-off from earlier: ends with ", s" (the filteredDatabaseStudents cut)
  if (trimmed.endsWith(', s')) {
    issues.push(`Line ${i+1}: possibly truncated: ${trimmed.substring(0,100)}`);
  }
  // Unbalanced JSX expression
  if (trimmed === '},' && i > 0) {
    // ok
  }
});

// Try a simple parse check via require
try {
  // Count JSX opening vs closing - approximate
  let depth = 0;
  let maxDepth = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const ch of line) {
      if (ch === '{') { depth++; if (depth > maxDepth) maxDepth = depth; }
      else if (ch === '}') depth--;
    }
    if (depth < 0) {
      issues.push(`Line ${i+1}: brace went negative (extra closing brace)`);
      depth = 0;
    }
  }
  issues.push(`Final brace depth: ${depth} (should be 0), max depth: ${maxDepth}`);
} catch(e) {
  issues.push('Error: ' + e.message);
}

// Check for the specific area around line 717 that was cut off
const cutArea = lines.slice(710, 725);
issues.push('\n--- Lines 711-725 ---');
cutArea.forEach((l, i) => issues.push(`${711+i}: ${l}`));

console.log(issues.join('\n'));
