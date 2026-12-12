// Printing and Word export for documents rendered by <DocumentView>.

export function printDocument() {
  window.print();
}

const WORD_CSS = `
body{direction:rtl;font-family:Arial,'David',sans-serif;font-size:14pt;line-height:1.6}
h1{font-size:22pt;text-align:center;margin:0}
h2{font-size:16pt;margin-top:18pt;border-bottom:1px solid #999}
.doc-sub{text-align:center;color:#444}
.doc-name{margin:10pt 0}
img{max-width:100%}
.no-word{display:none}
table{border-collapse:collapse;width:100%}
td{border:1px dashed #999;padding:8pt;vertical-align:top}
.line{border-bottom:1px solid #999;height:22pt}
`;

export function downloadWord(element, filename = 'יד-למורה') {
  if (!element) return;
  const html = `<!DOCTYPE html><html dir="rtl" lang="he"><head><meta charset="utf-8"><style>${WORD_CSS}</style></head><body>${element.innerHTML}</body></html>`;
  const blob = new Blob(['﻿', html], { type: 'application/msword' });
  downloadBlob(blob, `${safeName(filename)}.doc`);
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function safeName(s) {
  return String(s || 'קובץ').replace(/[\\/:*?"<>|]+/g, '').slice(0, 60).trim() || 'קובץ';
}
