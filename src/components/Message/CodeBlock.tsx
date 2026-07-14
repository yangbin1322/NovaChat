'use client';

import { useEffect, useRef, useState } from 'react';
import hljs from 'highlight.js';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  language: string;
  code: string;
}

export function CodeBlock({ language, code }: CodeBlockProps) {
  const ref = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (ref.current) {
      try {
        if (language && hljs.getLanguage(language)) {
          ref.current.innerHTML = hljs.highlight(code, { language }).value;
        } else {
          ref.current.innerHTML = hljs.highlightAuto(code).value;
        }
      } catch {
        ref.current.textContent = code;
      }
    }
  }, [code, language]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{language || 'text'}</span>
        <button className="code-copy-btn" onClick={copy} type="button">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? '已复制' : 'Copy'}
        </button>
      </div>
      <pre>
        <code ref={ref} className={`hljs language-${language}`}>
          {code}
        </code>
      </pre>
    </div>
  );
}
