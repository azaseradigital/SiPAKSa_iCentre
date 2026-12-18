const fs = require('fs');

const path = 'D:/DATA/PROJEK/icentre attauhid/src/pages/OrtuDashboardPage.tsx';
const content = fs.readFileSync(path, 'utf8');

const lines = content.split('\n');

let startIndex = -1;
let endIndex = -1;

for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('{recentTasks && recentTasks.length > 0 && (')) {
    startIndex = i;
  }
  // The block ends at line 436, which is:
  //               </div>
  //             )}
  // followed by:
  //               </>
  //             ) : (
  //               <div className="bg-amber-50 border border-amber-100 p-6 rounded-2xl text-center">
  if (startIndex !== -1 && lines[i].includes('              </>')) {
    endIndex = i - 1; // The line before </>
    break;
  }
}

if (startIndex !== -1 && endIndex !== -1) {
  const newLines = lines.slice(0, startIndex);
  newLines.push(`                <HolidayTaskHistory `);
  newLines.push(`                  recentTasks={recentTasks}`);
  newLines.push(`                  isAkhwatStudent={studentData?.gender === 'P'}`);
  newLines.push(`                  selectedYearMonth={\`\${new Date().getFullYear()}-\${String(new Date().getMonth() + 1).padStart(2, '0')}\`}`);
  newLines.push(`                />`);
  newLines.push(...lines.slice(endIndex));

  fs.writeFileSync(path, newLines.join('\n'));
  console.log('Replaced successfully');
} else {
  console.log('Failed to find bounds', startIndex, endIndex);
}
