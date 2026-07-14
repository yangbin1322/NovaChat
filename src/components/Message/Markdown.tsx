'use client';

import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { CodeBlock } from './CodeBlock';
import { Mermaid } from './Mermaid';

interface MarkdownProps {
  content: string;
}

function MarkdownImpl({ content }: MarkdownProps) {
  return (
    <div className="prose-nova">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          // Our CodeBlock/Mermaid render their own <pre>/<div>, so unwrap the
          // outer <pre> to avoid invalid nested block elements.
          pre({ children }: any) {
            return <>{children}</>;
          },
          code({ className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const lang = match?.[1] || '';
            const raw = String(children).replace(/\n$/, '');

            // react-markdown v9 no longer passes `inline`. Treat code with no
            // language class and no newline as inline; everything else is a block.
            const isInline = !className && !raw.includes('\n');
            if (isInline) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            if (lang === 'mermaid') {
              return <Mermaid chart={raw} />;
            }
            return <CodeBlock language={lang} code={raw} />;
          },
          // Ensure links open in a new tab safely.
          a({ href, children }: any) {
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export const Markdown = memo(MarkdownImpl);
