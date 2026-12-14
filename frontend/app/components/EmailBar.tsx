'use client'

import { useState } from 'react'
import axios from 'axios'

export default function EmailBar({ apiUrl, threadId }: { apiUrl: string; threadId: string }) {
  const [open, setOpen] = useState(false)
  const [sender, setSender] = useState('')
  const [receiver, setReceiver] = useState('')
  const [subject, setSubject] = useState('Your Travel Plan')
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    setStatus('')
    setError('')
    try {
      const res = await axios.post<{ status: string }>(`${apiUrl}/api/send-email`, {
        thread_id: threadId,
        sender,
        receiver,
        subject,
      })
      setStatus(res.data.status)
    } catch (err) {
      setError(`Email error: ${err instanceof Error ? err.message : 'Failed to send email'}`)
    } finally {
      setSending(false)
    }
  }

  if (!open) {
    return (
      <button type="button" className="secondary" onClick={() => setOpen(true)}>
        Email this plan
      </button>
    )
  }

  return (
    <form className="email" onSubmit={send}>
      <input aria-label="From email" type="email" required placeholder="From email" value={sender} onChange={(e) => setSender(e.target.value)} />
      <input aria-label="To email" type="email" required placeholder="To email" value={receiver} onChange={(e) => setReceiver(e.target.value)} />
      <input aria-label="Subject" type="text" required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
      <button type="submit" disabled={sending}>
        {sending ? 'Sending...' : 'Send'}
      </button>
      {status && <p className="success">{status}</p>}
      {error && <p className="error">{error}</p>}
    </form>
  )
}
