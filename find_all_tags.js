const fs = require('fs');
const content = fs.readFileSync('src/pages/HalaqahPage.tsx', 'utf8');
const lines = content.split('\n');

// Find return statement
let returnStart = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].trim() === 'return (') { returnStart = i; break; }
}

// Track all block-level tags
const blockTags = ['div', 'main', 'section', 'header', 'footer', 'nav', 'aside', 'article'];
const stack = [];

for (let i = returnStart; i < lines.length; i++) {
  const line = lines[i];
  for (const tag of blockTags) {
    // Opening (not self-closing)
    const openRe = new RegExp(`<${tag}[\\s>]`, 'g');
    const selfRe = new RegExp(`<${tag}[^>]*/>`,'g');
    const closeRe = new RegExp(`</${tag}>`, 'g');
    
    let opens = (line.match(openRe) || []).length - (line.match(selfRe) || []).length;
    let closes = (line.match(closeRe) || []).length;
    
    for (let j = 0; j < opens; j++) stack.push({ tag, line: i+1, content: line.trim().substring(0,60) });
    for (let j = 0; j < closes; j++) {
      // pop last matching tag
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].tag === tag) { stack.splice(k, 1); break; }
      }
    }
  }
}

console.log('Unclosed block tags:', stack.length);
stack.forEach(s => console.log(`  <${s.tag}> at line ${s.line}: ${s.content}`));
