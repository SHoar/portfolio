import { Children, isValidElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link } from 'react-router-dom';
import MermaidDiagram from './MermaidDiagram';

interface MarkdownArticleProps {
  markdown: string;
  stripTitle?: boolean;
}

function isAllowedMarkdownLink(href: string | undefined): boolean {
  if (!href) return false;

  try {
    const url = new URL(href);
    return url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export default function MarkdownArticle({ markdown, stripTitle = true }: MarkdownArticleProps) {
  let body = markdown;
  if (stripTitle) {
    body = body.replace(/^#\s+[^\n]+\n+/, '');
  }

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => (
          <h1 className="text-3xl md:text-4xl font-bold text-secondary-900 dark:text-white mb-6 mt-10 first:mt-0">
            {children}
          </h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-2xl md:text-3xl font-bold text-secondary-900 dark:text-white mb-4 mt-10 border-b border-secondary-200/80 dark:border-secondary-700/80 pb-2">
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-xl font-bold text-secondary-900 dark:text-white mb-3 mt-8">{children}</h3>
        ),
        p: ({ children }) => (
          <p className="text-lg leading-relaxed text-secondary-700 dark:text-secondary-200 mb-5">{children}</p>
        ),
        ul: ({ children }) => (
          <ul className="list-disc pl-6 mb-6 space-y-2 text-secondary-700 dark:text-secondary-200 text-lg">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="list-decimal pl-6 mb-6 space-y-2 text-secondary-700 dark:text-secondary-200 text-lg">
            {children}
          </ol>
        ),
        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
        blockquote: ({ children }) => (
          <blockquote className="border-l-4 border-primary-500 pl-4 my-6 text-secondary-600 dark:text-secondary-300 italic bg-primary-50/50 dark:bg-secondary-800/50 py-3 pr-4 rounded-r-lg">
            {children}
          </blockquote>
        ),
        hr: () => <hr className="my-10 border-secondary-200 dark:border-secondary-700" />,
        a: ({ href, children }) => {
          const className =
            'text-primary-600 dark:text-primary-400 font-medium underline decoration-primary-400/40 underline-offset-2 hover:decoration-primary-500 transition-colors';
          if (href?.startsWith('/blog/') || href === '/blog') {
            return (
              <Link to={href} className={className}>
                {children}
              </Link>
            );
          }
          if (!isAllowedMarkdownLink(href)) {
            return <>{children}</>;
          }
          return (
            <a href={href} className={className} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          );
        },
        table: ({ children }) => (
          <div className="overflow-x-auto my-8 rounded-xl border border-secondary-200 dark:border-secondary-700">
            <table className="min-w-full text-left text-sm md:text-base">{children}</table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-secondary-100 dark:bg-secondary-800 text-secondary-900 dark:text-white">{children}</thead>
        ),
        tbody: ({ children }) => <tbody className="divide-y divide-secondary-200 dark:divide-secondary-700">{children}</tbody>,
        tr: ({ children }) => <tr className="hover:bg-secondary-50/80 dark:hover:bg-secondary-800/40">{children}</tr>,
        th: ({ children }) => <th className="px-4 py-3 font-semibold">{children}</th>,
        td: ({ children }) => (
          <td className="px-4 py-3 text-secondary-700 dark:text-secondary-200 align-top">{children}</td>
        ),
        code: ({ className, children }) => {
          const language = /language-(\w+)/.exec(className ?? '')?.[1];
          if (language === 'mermaid') {
            return <MermaidDiagram chart={String(children).replace(/\n$/, '')} />;
          }

          const isBlock = Boolean(className);
          if (isBlock) {
            return <code className={`${className ?? ''} font-mono text-sm`}>{children}</code>;
          }
          return (
            <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-secondary-100 dark:bg-secondary-800 text-primary-700 dark:text-primary-300">
              {children}
            </code>
          );
        },
        pre: ({ children }) => {
          const childList = Children.toArray(children);
          if (childList.length === 1 && isValidElement(childList[0]) && childList[0].type === MermaidDiagram) {
            return <>{childList[0]}</>;
          }

          return (
            <pre className="text-sm leading-relaxed font-mono text-primary-100 bg-secondary-900 dark:bg-secondary-950 p-4 rounded-xl overflow-x-auto my-6">
              {children}
            </pre>
          );
        },
        strong: ({ children }) => (
          <strong className="font-semibold text-secondary-900 dark:text-white">{children}</strong>
        ),
      }}
    >
      {body}
    </ReactMarkdown>
  );
}
