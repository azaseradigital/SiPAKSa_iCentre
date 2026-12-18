const fs = require('fs');
const content = fs.readFileSync('src/pages/HalaqahPage.tsx', 'utf8');
const lines = content.split('\n');

// Find the return statement start
let returnStart = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].trim() === 'return (') {
    returnStart = i;
    break;
  }
}
console.log('Return starts at line:', returnStart + 1);

// Track div depth from return
let depth = 0;
let maxDepth = 0;
let lastOpenLine = -1;
const stack = [];

for (let i = returnStart; i < lines.length; i++) {
  const line = lines[i];
  
  // Count opening divs (self-closing don't count)
  const openMatches = line.match(/<div[\s>]/g) || [];
  const selfClosing = line.match(/<div[^>]*\/>/g) || [];
  const closeMatches = line.match(/<\/div>/g) || [];
  
  const opens = openMatches.length - selfClosing.length;
  const closes = closeMatches.length;
  
  for (let j = 0; j < opens; j++) {
    stack.push(i + 1);
    depth++;
  }
  for (let j = 0; j < closes; j++) {
    stack.pop();
    depth--;
  }
  
  if (depth < 0) {
    console.log(`Line ${i+1}: depth went negative! Extra </div>`);
    depth = 0;
  }
  
  if (depth > maxDepth) maxDepth = depth;
}

console.log('Final div depth:', depth, '(should be 0)');
console.log('Max depth reached:', maxDepth);
if (stack.length > 0) {
  console.log('Unclosed divs opened at lines:', stack.slice(-10));
}
