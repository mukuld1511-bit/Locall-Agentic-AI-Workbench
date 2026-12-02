import React from 'react';

interface RichMarkdownProps {
  text: string;
  compact?: boolean;
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Match inline code, bold (**...**), italic (*...*), or markdown links [text](url)
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*(?!\*)[^*]+\*(?!\*)|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="px-1 py-0.5 mx-0.5 bg-slate-900 text-[#00f0ff] font-mono text-[0.88em] border border-black"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      tokens.push(
        <strong key={key++} className="font-black text-black">
          {renderInline(token.slice(2, -2))}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={key++} className="italic">
          {renderInline(token.slice(1, -1))}
        </em>
      );
    } else if (token.startsWith('[')) {
      const mLink = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (mLink) {
        tokens.push(
          <a
            key={key++}
            href={mLink[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-bold text-blue-700 hover:text-black"
          >
            {mLink[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.includes('|');
}

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  if (!isTableRow(trimmed)) return false;
  const cells = trimmed
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
}

function renderMarkdownBlocks(src: string, compact: boolean, keyPrefix = 'b'): React.ReactNode[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let bIdx = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Collapsible <details><summary>...</summary>...</details> block (used by Sovereign tool_trace)
    if (trimmed.startsWith('<details>')) {
      const detailLines: string[] = [];
      while (i < lines.length) {
        detailLines.push(lines[i]);
        if (lines[i].includes('</details>')) {
          i += 1;
          break;
        }
        i += 1;
      }
      const joined = detailLines.join('\n');
      const sumMatch = /<summary>([\s\S]*?)<\/summary>/.exec(joined);
      const summaryText = sumMatch ? sumMatch[1].trim() : 'Execution Details';
      const innerBody = joined
        .replace(/<details>/g, '')
        .replace(/<\/details>/g, '')
        .replace(/<summary>[\s\S]*?<\/summary>/, '')
        .trim();
      blocks.push(
        <details
          key={`${keyPrefix}-${bIdx++}`}
          className="mt-2 bg-slate-900 text-slate-100 border-2 border-black p-2 font-mono text-[11px]"
        >
          <summary className="cursor-pointer font-black text-[#00f0ff] select-none">
            {summaryText}
          </summary>
          <div className="mt-2 space-y-1 text-slate-200 border-t border-slate-700 pt-2">
            {renderMarkdownBlocks(innerBody, true, `${keyPrefix}-d${bIdx}`)}
          </div>
        </details>
      );
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'code';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push(
        <div
          key={`${keyPrefix}-${bIdx++}`}
          className="my-2 border-2 border-black bg-[#0d1117] text-slate-100 shadow-[3px_3px_0px_#000]"
        >
          <div className="px-2.5 py-1 bg-black text-[#00f0ff] text-[10px] font-mono font-black uppercase tracking-wider border-b border-slate-700 flex justify-between items-center">
            <span>{lang}</span>
          </div>
          <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono text-emerald-300">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Display math block $$ ... $$
    if (trimmed.startsWith('$$')) {
      const mathLines: string[] = [];
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        mathLines.push(trimmed.slice(2, -2).trim());
        i += 1;
      } else {
        i += 1;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mathLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) {
          const tail = lines[i].trim().replace(/\$\$$/, '').trim();
          if (tail) mathLines.push(tail);
          i += 1;
        }
      }
      blocks.push(
        <div
          key={`${keyPrefix}-${bIdx++}`}
          className="my-2 px-3 py-2 bg-[#fffdf0] border-2 border-black font-mono text-[12px] text-black overflow-x-auto font-bold"
        >
          {mathLines.join('\n')}
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`${keyPrefix}-${bIdx++}`} className="my-3 border-t-2 border-black" />);
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1].length;
      const cls =
        level === 1
          ? 'text-base font-black uppercase tracking-tight border-b-2 border-black pb-1 mt-3 mb-1.5 text-black'
          : level === 2
            ? 'text-sm font-black uppercase tracking-tight mt-3 mb-1 text-black bg-[#ffe600]/60 px-1.5 py-0.5 inline-block border border-black'
            : level === 3
              ? 'text-xs font-black uppercase mt-2.5 mb-1 text-black'
              : 'text-xs font-bold mt-2 mb-1 text-slate-800';
      blocks.push(
        <div key={`${keyPrefix}-${bIdx++}`} className={cls}>
          {renderInline(hMatch[2])}
        </div>
      );
      i += 1;
      continue;
    }

    // Markdown table
    if (isTableRow(trimmed) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={`${keyPrefix}-${bIdx++}`}
          className="my-2.5 overflow-x-auto border-2 border-black shadow-[3px_3px_0px_#000] bg-white"
        >
          <table className="w-full text-left border-collapse font-mono text-[11px]">
            <thead>
              <tr className="bg-black text-[#ffe600]">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-1.5 border border-slate-700 font-black uppercase">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-[#f5f4ef]'}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 border border-black text-black align-top">
                      {renderInline(row[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`${keyPrefix}-${bIdx++}`}
          className="my-2 pl-3 pr-2 py-1.5 border-l-4 border-black bg-[#f5f4ef] text-slate-800 italic"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`${keyPrefix}-${bIdx++}`} className={`list-disc pl-5 space-y-1 ${compact ? 'my-1' : 'my-1.5'}`}>
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`${keyPrefix}-${bIdx++}`} className={`list-decimal pl-5 space-y-1 ${compact ? 'my-1' : 'my-1.5'}`}>
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Normal paragraph (collect consecutive plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        !t ||
        t.startsWith('```') ||
        t.startsWith('<details>') ||
        t.startsWith('$$') ||
        t.startsWith('>') ||
        /^(#{1,4})\s+/.test(t) ||
        /^[-*+]\s+/.test(t) ||
        /^\d+\.\s+/.test(t) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t) ||
        (isTableRow(t) && i + 1 < lines.length && isTableDivider(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={`${keyPrefix}-${bIdx++}`} className={`${compact ? 'my-1' : 'my-1.5'} leading-relaxed`}>
        {renderInline(paraLines.join('\n'))}
      </p>
    );
  }

  return blocks;
}

export const RichMarkdown: React.FC<RichMarkdownProps> = ({ text, compact = false }) => {
  return (
    <div className={`space-y-1 break-words ${compact ? 'text-[11px]' : 'text-[13px]'}`}>
      {renderMarkdownBlocks(text || '', compact)}
    </div>
  );
};

