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
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

  const lines = md.split('\n');
  let html = '';
  let inList = false;
  const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '' || line === '---') { closeList(); continue; }
    if (line.startsWith('## ')) { closeList(); html += `<h3>${inline(line.slice(3))}</h3>`; continue; }
    if (line.startsWith('# ')) { closeList(); html += `<h2>${inline(line.slice(2))}</h2>`; continue; }
    if (line.startsWith('- ')) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${inline(line.slice(2))}</li>`;
      continue;
    }
    closeList();
    html += `<p>${inline(line)}</p>`;
  }
  closeList();
  return html;
}
