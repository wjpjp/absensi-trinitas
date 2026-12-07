function safeCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  // Cegah formula injection saat file dibuka di Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return text;
}

function escapeCell(value) {
  const text = safeCell(value);
  if (/[",\r\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function toCsv(headers, rows) {
  const head = headers.map((header) => escapeCell(header.label)).join(',');
  const body = rows.map((row) => headers.map((header) => escapeCell(row[header.key])).join(','));
  return `\uFEFF${[head, ...body].join('\r\n')}\r\n`;
}

export function sendCsv(res, filename, content) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(content);
}
