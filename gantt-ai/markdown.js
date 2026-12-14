// Minimal Markdown → HTML converter for the release notes section. Deliberately NOT shared
// with the app's own markdown renderer (resources/js/app.js) — same reasoning as i18n.js:
// the website is a standalone deliverable with its own lifecycle. Only supports the subset
// actually used in docs/release-notes/**/*.md: headings, bold, inline code, bullet lists,
// paragraphs. No tables/links/images — the release notes don't use them.
// Drops the leading "# Gantt AI — Release Notes" line — redundant once the text is already
// inside a page section titled "Release notes"/"What's new".
function stripMdH1(md) {
  return md.replace(/^#\s+.*\n?/, '');
}

function releaseNotesMarkdownToHtml(md) {
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const inline = s => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>');

  // Lines wrapped in the source belong to the same paragraph / bullet.
  let html = '';
  let para = [];
  let item = null;
  let inList = '';
  const flushPara = () => { if (para.length) { html += `<p>${inline(para.join(' '))}</p>`; para = []; } };
  const flushItem = () => { if (item !== null) { html += `<li>${inline(item)}</li>`; item = null; } };
  const closeList = () => { flushItem(); if (inList) { html += `</${inList}>`; inList = ''; } };

  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (line === '' || line === '---') { flushPara(); closeList(); continue; }
    if (line.startsWith('## ')) { flushPara(); closeList(); html += `<h3>${inline(line.slice(3))}</h3>`; continue; }
    if (line.startsWith('# ')) { flushPara(); closeList(); html += `<h2>${inline(line.slice(2))}</h2>`; continue; }
    const bullet = line.match(/^([-*]|\d+\.) /);
    if (bullet) {
      const type = bullet[1].endsWith('.') ? 'ol' : 'ul';
      flushPara(); flushItem();
      if (inList !== type) { closeList(); html += `<${type}>`; inList = type; }
      item = line.slice(bullet[0].length);
      continue;
    }
    if (item !== null) { item += ' ' + line; continue; }
    para.push(line);
  }
  flushPara(); closeList();
  return html;
}
