const fs = require('fs');
const path = require('path');

const dir = 'c:/Users/PC/Desktop/nerding/term';
const files = fs.readdirSync(dir);
const out = [];

for (const f of files) {
  const fp = path.join(dir, f);
  const stat = fs.statSync(fp);
  if (!stat.isFile()) continue;
  
  try {
    const buf = fs.readFileSync(fp);
    const d = buf.toString('utf-8');
    
    // Try to parse as JSON
    let j;
    try {
      j = JSON.parse(d);
    } catch(e) {
      // Try to handle escaped newlines
      try {
        // Replace literal \n with actual newline
        const cleaned = d.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"');
        j = JSON.parse(cleaned);
        out.push('=== ' + f + ' === (needed cleanup)');
      } catch(e2) {
        out.push('=== ' + f + ' === PARSE ERROR: ' + e.message);
        out.push('First 300 bytes hex: ' + buf.slice(0, 300).toString('hex'));
        continue;
      }
    }
    
    const keys = Object.keys(j[0] || {});
    out.push('=== ' + f + ' === ' + j.length + ' questions, keys: ' + JSON.stringify(keys));
    
    // Show first 3 answers
    for (let i = 0; i < Math.min(3, j.length); i++) {
      const q = j[i];
      const answer = q.answer || q['答案'] || '';
      out.push('  [' + i + '] Q: ' + (q.question || q['题目'] || q.content || '').substring(0, 60));
      out.push('      A: ' + answer.substring(0, 200));
    }
    out.push('');
  } catch (e) {
    out.push('=== ' + f + ' === ERROR: ' + e.message);
  }
}

// Summary
out.push('========================================');
out.push('Total files: ' + files.length);
let total = 0;
for (const f of files) {
  const fp = path.join(dir, f);
  if (fs.statSync(fp).isFile()) {
    try {
      const d = fs.readFileSync(fp, 'utf-8');
      let j;
      try { j = JSON.parse(d); } catch(e) {
        const cleaned = d.replace(/\\n/g, '\n');
        j = JSON.parse(cleaned);
      }
      total += j.length;
      out.push('  ' + f + ': ' + j.length + ' questions');
    } catch(e) {
      out.push('  ' + f + ': ERROR');
    }
  }
}
out.push('Total questions: ' + total);

fs.writeFileSync('c:/Users/PC/Desktop/nerding/term_analysis.txt', out.join('\n'), 'utf-8');
console.log('Analysis written to term_analysis.txt');
