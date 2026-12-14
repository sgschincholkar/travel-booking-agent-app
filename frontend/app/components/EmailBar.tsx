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
    if (!open) {
      setOpen(true)
      return
    }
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

  return (
    <form className={open ? 'email-bar open' : 'email-bar'} onSubmit={send} noValidate={!open}>
      {open && (
        <div className="email-extra">
          <input aria-label="From email" type="email" required autoFocus placeholder="From: your sending address" value={sender} onChange={(e) => setSender(e.target.value)} />
          <input aria-label="Subject" type="text" required placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </div>
      )}
      <div className="email-main">
        <input aria-label="Recipient email" type="email" required placeholder="recipient@email.com" value={receiver} onChange={(e) => setReceiver(e.target.value)} />
        <button type="submit" disabled={sending}>
          {sending ? 'Sending...' : open ? 'Send email' : 'Email this plan'}
        </button>
      </div>
      {status && <p className="good">{status}</p>}
      {error && <p className="error">{error}</p>}
    </form>
  )
}
