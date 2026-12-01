import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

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
};

export function Markdown({ children, className = '' }) {
  const [selectedImage, setSelectedImage] = useState(null);
  const imageComponents = { ...components, img: ({ src, alt }) => (
    <button type="button" onClick={() => setSelectedImage({ src, alt })} className="block w-full">
      <img src={src} alt={alt || ''} loading="lazy" className="mt-4 max-h-48 w-full cursor-zoom-in rounded-lg object-contain transition hover:opacity-90" />
    </button>
  ) };

  return (
    <>
      <div className={`markdown-body break-words ${className}`}>
        <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={imageComponents}>
          {children || ''}
        </ReactMarkdown>
      </div>
      {selectedImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true" onClick={() => setSelectedImage(null)}>
          <img src={selectedImage.src} alt={selectedImage.alt || ''} className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl" />
        </div>
      )}
    </>
  );
}
