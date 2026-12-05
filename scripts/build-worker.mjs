import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const baseHtml = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const stage3 = readFileSync(new URL('../features/study-stage3.js', import.meta.url), 'utf8');
const examSession = readFileSync(new URL('../features/exam-session.js', import.meta.url), 'utf8');
const stage4 = readFileSync(new URL('../features/jamb-stage4.js', import.meta.url), 'utf8');
const subjectUpgrade = readFileSync(new URL('../features/subject-upgrade.js', import.meta.url), 'utf8');
const schoolExams = readFileSync(new URL('../features/school-exams.js', import.meta.url), 'utf8');
const qualityFixes = readFileSync(new URL('../features/quality-fixes.js', import.meta.url), 'utf8');
const liveClassrooms = readFileSync(new URL('../features/live-classrooms.js', import.meta.url), 'utf8');
const adminStage6 = readFileSync(new URL('../features/admin-stage6.js', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../dist/studynaija.css', import.meta.url), 'utf8');
const v5Css = readFileSync(new URL('../dist/v5-theme.css', import.meta.url), 'utf8');
const v5Theme = readFileSync(new URL('../dist/v5-theme.js', import.meta.url), 'utf8');
const studentDashboard = readFileSync(new URL('../features/student-dashboard.js', import.meta.url), 'utf8');
const html = baseHtml.replace('</head>', () => `<style>
${theme}
${v5Css}
</style><script>${v5Theme}</script></head>`).replace('</body></html>', `<script>\n${stage3}\n</script><script>\n${examSession}\n</script><script>\n${stage4}\n</script><script>\n${subjectUpgrade}\n</script><script>\n${schoolExams}\n</script><script>\n${qualityFixes}\n</script><script>\n${liveClassrooms}\n</script><script>\n${adminStage6}\n</script><script>\n${studentDashboard}\n</script></body></html>`);
const worker = readFileSync(new URL('../worker/index.js', import.meta.url), 'utf8');
const bank = readFileSync(new URL('../worker/jamb-bank.js', import.meta.url), 'utf8').replaceAll('export const ', 'const ').replaceAll('export function ', 'function ');
mkdirSync(new URL('../dist/server/', import.meta.url), {recursive:true});
writeFileSync(new URL('../dist/server/index.js', import.meta.url), `const SITE_HTML = ${JSON.stringify(html)};\n${bank}\n${worker}`);
console.log('Built server with embedded learning application');
