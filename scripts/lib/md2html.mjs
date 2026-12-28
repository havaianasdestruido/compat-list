/**
 * A deliberately small markdown → HTML converter.
 *
 * The statistics and Baseline pages are computed by scripts/gen/stats.mjs and
 * scripts/gen/baseline.mjs, which emit the same markdown as the rest of the site. Several
 * megabytes of markdown tables are far too heavy for the webpack/MDX pipeline (Docusaurus
 * needs gigabytes of heap to compile them), so those page families are converted here and
 * published as static HTML next to the entry pages. Only the subset of markdown that the
 * generators actually produce is supported:
 *
 *   front matter · # headings · paragraphs · pipe tables · - lists · 1. lists
 *   `code` · **bold** · [links](url) · > quotes · ::: admonitions · raw HTML passthrough
 */

import {escapeHtml} from './html.mjs';

const ADMONITION_LABEL = {
  note: 'Note',
  tip: 'Tip',
  info: 'Note',
  warning: 'Warning',
  danger: 'Warning',
  caution: 'Warning',
};

/** Split a generated markdown document into front matter and body. */
export function splitMarkdown(source) {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(source);
  if (!match) return {front: {}, body: source};
  const front = {};
  for (const line of match[1].split('\n')) {
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line.trim());
    if (!pair) continue;
    let value = pair[2];
    if (value.startsWith('"') && value.endsWith('"')) {
      try {
        value = JSON.parse(value);
      } catch {
        value = value.slice(1, -1);
      }
    }
    front[pair[1]] = value;
  }
  return {front, body: source.slice(match[0].length)};
}

export function mdToHtml(source) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index++;
      continue;
    }

    // ---- fenced code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const buffer = [];
      index++;
      while (index < lines.length && !lines[index].startsWith('```')) buffer.push(lines[index++]);
      index++;
      out.push(
        lang === 'mermaid'
          ? `<pre class="mermaid-source"><code>${escapeHtml(buffer.join('\n'))}</code></pre>`
          : `<pre class="code"><code>${escapeHtml(buffer.join('\n'))}</code></pre>`,
      );
      continue;
    }

    // ---- admonition (:::info … :::)
    const admonition = /^:::\s*(\w+)\s*(.*)$/.exec(line);
    if (admonition && ADMONITION_LABEL[admonition[1]]) {
      const kind = admonition[1];
      const title = (admonition[2] || ADMONITION_LABEL[kind]).trim();
      const buffer = [];
      index++;
      while (index < lines.length && !/^:::\s*$/.test(lines[index])) buffer.push(lines[index++]);
      index++;
      out.push(
        `<div class="callout ${escapeHtml(kind)}"><strong>${inlineMd(title)}</strong>${mdToHtml(buffer.join('\n'))}</div>`,
      );
      continue;
    }

    // ---- heading
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, '')
        .trim()
        .replace(/\s+/g, '-');
      out.push(`<h${level} id="${escapeHtml(id)}">${inlineMd(text)}</h${level}>`);
      index++;
      continue;
    }

    // ---- horizontal rule
    if (/^-{3,}$/.test(line.trim())) {
      out.push('<hr>');
      index++;
      continue;
    }

    // ---- table
    if (line.includes('|') && index + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[index + 1])) {
      const header = splitRow(line);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(splitRow(lines[index]));
        index++;
      }
      out.push(
        `<div class="scroll"><table><thead><tr>${header
          .map((cell) => `<th scope="col">${inlineMd(cell)}</th>`)
          .join('')}</tr></thead><tbody>${rows
          .map((row) => `<tr>${row.map((cell) => `<td>${inlineMd(cell)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    // ---- lists
    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items = [];
      while (index < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[index])) {
        const buffer = [lines[index].replace(/^\s*(?:[-*]|\d+\.)\s+/, '')];
        index++;
        while (index < lines.length && lines[index].trim() && !/^\s*(?:[-*]|\d+\.)\s+/.test(lines[index]) && !/^[#|>`]/.test(lines[index].trim()) && !/^\s*$/.test(lines[index])) {
          buffer.push(lines[index].trim());
          index++;
        }
        items.push(`<li>${inlineMd(buffer.join(' '))}</li>`);
      }
      out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      continue;
    }

    // ---- blockquote
    if (line.startsWith('>')) {
      const buffer = [];
      while (index < lines.length && (lines[index].startsWith('>') || (buffer.length && lines[index].trim() && !/^[#|\-*\d]/.test(lines[index].trim())))) {
        buffer.push(lines[index].replace(/^>\s?/, ''));
        index++;
      }
      out.push(`<blockquote>${mdToHtml(buffer.join('\n'))}</blockquote>`);
      continue;
    }

    // ---- paragraph
    const buffer = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^(#{1,6}\s|```|:::|>|\s*[-*]\s|\s*\d+\.\s)/.test(lines[index]) &&
      !(lines[index].includes('|') && index + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[index + 1] ?? ''))
    ) {
      buffer.push(lines[index]);
      index++;
    }
    if (buffer.length) out.push(`<p>${inlineMd(buffer.join('\n'))}</p>`);
  }

  return out.join('\n');
}

function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim());
}

const LINK = /\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

/** Inline markdown: raw HTML passes through, links/code/bold are converted. */
export function inlineMd(text) {
  let value = String(text ?? '');
  // protect raw HTML tags produced by md.mjs (they are intentionally unescaped)
  const html = [];
  value = value.replace(/<(b|span|code|em|strong|br|details|summary|pre|div|a)\b[^>]*\/?>/gi, (match) => {
    html.push(match);
    return `\u0000${html.length - 1}\u0000`;
  });
  value = escapeHtml(value);
  value = value
    .replace(LINK, (_m, label, href) => `<a href="${href}">${label}</a>`)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  return value.replace(/\u0000(\d+)\u0000/g, (_m, id) => html[Number(id)]);
}
