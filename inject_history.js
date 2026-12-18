const fs = require('fs');

const path = 'D:/DATA/PROJEK/icentre attauhid/src/pages/OrtuDashboardPage.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Add import
if (!content.includes('HolidayTaskHistory')) {
  content = content.replace(
    "import RecentViolations from '../components/RecentViolations';",
    "import RecentViolations from '../components/RecentViolations';\nimport HolidayTaskHistory from '../components/HolidayTaskHistory';"
  );
}

// 2. Replace the history block
// The block starts with "                {recentTasks && recentTasks.length > 0 && ("
// and ends with "                </div>\n              </div>\n            )}" but let's be careful.
const startMarker = "{recentTasks && recentTasks.length > 0 && (\\s*<div className=\"mt-6 mb-4\">";
const endRegex = /<div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">[\s\S]*?\{recentTasks\.map\(\(dayData\) => \{[\s\S]*?\}\)\]\}[\s\S]*?<\/div>\s*<\/div>\s*\)\}/;

content = content.replace(endRegex, `<HolidayTaskHistory 
                  recentTasks={recentTasks}
                  isAkhwatStudent={studentData?.gender === 'P'}
                  selectedYearMonth={\`\${new Date().getFullYear()}-\${String(new Date().getMonth() + 1).padStart(2, '0')}\`}
                />
              </div>
            )}`);

// Clean up the top part if needed
content = content.replace(/\{recentTasks && recentTasks\.length > 0 && \(\s*<div className="mt-6 mb-4">\s*<h3 className="text-sm font-bold text-slate-800 mb-3 px-1 flex items-center gap-2">\s*<Clock size=\{16\} className="text-slate-400" \/>\s*Riwayat Lengkap Bulan Ini\s*<\/h3>\s*\/\* ─── CARD VIEW \(Optimized for Mobile\/Wali Santri\) ─── \*\/\s*<HolidayTaskHistory/, "<HolidayTaskHistory");


fs.writeFileSync(path, content);
console.log('Injected HolidayTaskHistory');
