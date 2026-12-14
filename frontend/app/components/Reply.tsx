import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function Reply({ text, folded }: { text: string; folded: boolean }) {
  const body = (
    <div className="reply">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          img: () => null,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )

  if (!folded) return body
  return (
    <details>
      <summary>Full reply (this is what gets emailed)</summary>
      {body}
    </details>
  )
}
