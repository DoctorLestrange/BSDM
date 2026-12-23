import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';
import type { BlockNode, InlineToken, ListItem } from '../lib/markdown';
import { copyToClipboard } from '../utils/clipboard';

interface CodeBlockProps {
  lang: string;
  code: string;
}

function CodeBlock({ lang, code }: CodeBlockProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    setStatus(ok ? 'copied' : 'failed');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus('idle'), 1800);
  };

  return (
    <div
      className="my-6 rounded-lg border overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-code)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div
        className="flex items-center justify-between px-4 py-2 border-b"
        style={{
          backgroundColor: 'var(--bg-code-header)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
          {lang || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${lang || 'code'} snippet`}
          className="inline-flex items-center gap-1.5 text-xs font-sans font-medium whitespace-nowrap shrink-0 cursor-pointer focus-accent rounded px-1.5 py-0.5 transition-colors"
          style={{
            color:
              status === 'copied'
                ? 'var(--success)'
                : status === 'failed'
                ? 'var(--accent-alt)'
                : 'var(--text-secondary)',
          }}
        >
          {status === 'copied' ? (
            <>
              <Check className="w-3.5 h-3.5 anim-check-pop" />
              <span>Copied</span>
            </>
          ) : status === 'failed' ? (
            <span>Copy failed</span>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className="p-4 overflow-x-auto thin-scroll font-mono code-block-text leading-relaxed"
        style={{ color: 'var(--text-primary)' }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(tokens: InlineToken[], keyPrefix = 'in'): React.ReactNode {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text':
        return <React.Fragment key={key}>{token.value}</React.Fragment>;
      case 'code':
        return (
          <code
            key={key}
            className="font-mono text-[0.86em] px-1.5 py-0.5 rounded break-words"
            style={{
              backgroundColor: 'var(--inline-code-bg)',
              color: 'var(--text-primary)',
            }}
          >
            {token.value}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            {renderInline(token.children, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {renderInline(token.children, key)}
          </em>
        );
      case 'link': {
        const isExternal = /^https?:\/\//i.test(token.href);
        return (
          <a
            key={key}
            href={token.href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="underline underline-offset-4 transition-opacity hover:opacity-80"
            style={{
              color: 'var(--accent)',
              textDecorationColor: 'var(--accent-border)',
            }}
          >
            {renderInline(token.children, key)}
          </a>
        );
      }
      default:
        return null;
    }
  });
}

function renderListItems(items: ListItem[], ordered: boolean, keyPrefix: string): React.ReactNode {
  return items.map((item, idx) => {
    const key = `${keyPrefix}-${idx}`;
    const isTask = typeof item.checked === 'boolean';
    return (
      <li
        key={key}
        className={`pl-1 ${isTask ? 'list-none -ml-5 flex items-start gap-2.5' : ''}`}
      >
        {isTask && (
          <span
            aria-hidden="true"
            className="mt-1.5 w-3.5 h-3.5 rounded border inline-flex items-center justify-center shrink-0"
            style={{
              backgroundColor: item.checked ? 'var(--accent)' : 'transparent',
              borderColor: item.checked ? 'var(--accent)' : 'var(--border-strong)',
              color: 'var(--accent-fg)',
            }}
          >
            {item.checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <span>{renderInline(item.children, key)}</span>
          {item.subItems && item.subItems.length > 0 && (
            <ul className="mt-2 ml-5 space-y-1.5 list-disc">
              {renderListItems(item.subItems, ordered, `${key}-sub`)}
            </ul>
          )}
        </div>
      </li>
    );
  });
}

interface MarkdownRendererProps {
  blocks: BlockNode[];
  onCopyHeadingLink?: (id: string) => void;
}

export function MarkdownRenderer({ blocks, onCopyHeadingLink }: MarkdownRendererProps) {
  const renderBlock = (block: BlockNode, idx: number): React.ReactNode => {
    switch (block.type) {
      case 'heading': {
        const headingBase =
          'group scroll-mt-24 font-display tracking-tight headline-balance flex items-baseline gap-2';
        const anchorBtn = (
          <a
            href={`#${block.id}`}
            onClick={(e) => {
              if (onCopyHeadingLink) {
                e.preventDefault();
                onCopyHeadingLink(block.id);
              }
            }}
            aria-label={`Link to section ${block.text}`}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0"
            style={{ color: 'var(--accent)' }}
          >
            <Link2 className="w-4 h-4" />
          </a>
        );

        if (block.level === 1) {
          return (
            <h1
              key={idx}
              id={block.id}
              className="scroll-mt-24 font-display font-semibold text-3xl sm:text-[2.45rem] tracking-[-0.028em] leading-[1.12] headline-balance mb-6"
              style={{ color: 'var(--text-primary)' }}
            >
              {renderInline(block.tokens, `h1-${idx}`)}
            </h1>
          );
        }
        if (block.level === 2) {
          return (
            <h2
              key={idx}
              id={block.id}
              className={`${headingBase} text-xl sm:text-2xl font-semibold mt-12 mb-4 pb-2.5 border-b`}
              style={{
                color: 'var(--text-primary)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span>{renderInline(block.tokens, `h2-${idx}`)}</span>
              {anchorBtn}
            </h2>
          );
        }
        if (block.level === 3) {
          return (
            <h3
              key={idx}
              id={block.id}
              className={`${headingBase} text-lg font-semibold mt-9 mb-3`}
              style={{ color: 'var(--text-primary)' }}
            >
              <span>{renderInline(block.tokens, `h3-${idx}`)}</span>
              {anchorBtn}
            </h3>
          );
        }
        return (
          <h4
            key={idx}
            id={block.id}
            className="scroll-mt-24 font-display text-base font-semibold mt-6 mb-2"
            style={{ color: 'var(--text-primary)' }}
          >
            {renderInline(block.tokens, `h4-${idx}`)}
          </h4>
        );
      }

      case 'paragraph':
        return (
          <p key={idx} className="reading-prose reading-paragraph">
            {renderInline(block.tokens, `p-${idx}`)}
          </p>
        );

      case 'code':
        return <CodeBlock key={idx} lang={block.lang} code={block.code} />;

      case 'blockquote':
        return (
          <blockquote
            key={idx}
            className="my-6 px-5 py-4 rounded-lg border reading-measure [&>p:last-child]:mb-0 [&>p]:text-[0.95em]"
            style={{
              backgroundColor: 'var(--bg-recessed)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {block.blocks.map((inner, innerIdx) => renderBlock(inner, innerIdx))}
          </blockquote>
        );

      case 'list': {
        const hasTasks = block.items.some((item) => typeof item.checked === 'boolean');
        if (block.ordered) {
          return (
            <ol
              key={idx}
              className="reading-prose reading-measure my-4 ml-6 space-y-2 list-decimal marker:font-sans marker:text-sm marker:font-medium"
            >
              {renderListItems(block.items, true, `ol-${idx}`)}
            </ol>
          );
        }
        return (
          <ul
            key={idx}
            className={`reading-prose reading-measure my-4 ml-5 space-y-2 ${
              hasTasks ? 'list-none' : 'list-disc'
            }`}
          >
            {renderListItems(block.items, false, `ul-${idx}`)}
          </ul>
        );
      }

      case 'table':
        return (
          <div
            key={idx}
            className="my-6 overflow-x-auto thin-scroll rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <table className="w-full text-left border-collapse font-sans text-sm">
              <thead>
                <tr
                  className="border-b"
                  style={{
                    backgroundColor: 'var(--bg-recessed)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {block.headers.map((cell, ci) => {
                    const align = block.aligns[ci] || 'left';
                    return (
                      <th
                        key={ci}
                        className={`px-4 py-3 font-semibold whitespace-nowrap ${
                          align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left'
                        }`}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {renderInline(cell, `th-${idx}-${ci}`)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr
                    key={ri}
                    className="border-t transition-colors"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {row.map((cell, ci) => {
                      const align = block.aligns[ci] || 'left';
                      return (
                        <td
                          key={ci}
                          className={`px-4 py-3 align-top tabular-nums ${
                            align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left'
                          }`}
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {renderInline(cell, `td-${idx}-${ri}-${ci}`)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'hr':
        return (
          <hr
            key={idx}
            className="my-10 border-0 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        );

      default:
        return null;
    }
  };

  return <article className="min-w-0">{blocks.map((block, idx) => renderBlock(block, idx))}</article>;
}
