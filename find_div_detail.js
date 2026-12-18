const fs = require('fs');
const content = fs.readFileSync('src/pages/HalaqahPage.tsx', 'utf8');
const lines = content.split('\n');

let returnStart = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].trim() === 'return (') { returnStart = i; break; }
}

let depth = 0;
const stack = [];

for (let i = returnStart; i < lines.length; i++) {
  const line = lines[i];
  const openMatches = (line.match(/<div[\s>]/g) || []).length;
  const selfClose = (line.match(/<div[^>]*\/>/g) || []).length;
  const closeMatches = (line.match(/<\/div>/g) || []).length;
  
  const opens = openMatches - selfClose;
  const closes = closeMatches;
  
  for (let j = 0; j < opens; j++) stack.push(i + 1);
  for (let j = 0; j < closes; j++) stack.pop();
  
  depth = stack.length;
  
  // Print when depth changes significantly 
  if (opens > 0 || closes > 0) {
    if (depth <= 1 || (opens !== closes)) {
      console.log(`Line ${i+1} [depth=${depth}] +${opens}/-${closes}: ${line.trim().substring(0,70)}`);
    }
  }
}

console.log('\nFinal stack (unclosed divs at lines):', stack);
