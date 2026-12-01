import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const components = {
  h1: ({ children }) => <h1 className="mt-5 text-2xl font-semibold text-slate-950 first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mt-5 text-xl font-semibold text-slate-950 first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-4 text-lg font-semibold text-slate-950 first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="mt-3 leading-7 text-slate-700 first:mt-0">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1 pl-6 text-slate-700">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1 pl-6 text-slate-700">{children}</ol>,
  li: ({ children }) => <li className="leading-7">{children}</li>,
  blockquote: ({ children }) => <blockquote className="mt-4 border-l-4 border-blue-300 bg-blue-50 px-4 py-2 text-slate-700">{children}</blockquote>,
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-blue-700 underline underline-offset-2">{children}</a>,
  code: ({ className, children }) => (
    <code className={`${className ? 'block overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-100' : 'rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-800'} ${className || ''}`}>
      {children}
    </code>
  ),
  table: ({ children }) => <div className="mt-4 overflow-x-auto"><table className="w-full border-collapse text-sm text-slate-700">{children}</table></div>,
  th: ({ children }) => <th className="border border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-slate-200 px-3 py-2">{children}</td>,
  img: ({ src, alt }) => (
    <a href={src} target="_blank" rel="noreferrer" className="block">
      <img src={src} alt={alt || ''} loading="lazy" className="mt-4 max-h-96 w-full cursor-zoom-in rounded-lg object-cover transition hover:opacity-90" />
    </a>
  ),
};

export function Markdown({ children, className = '' }) {
  return (
    <div className={`markdown-body break-words ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
