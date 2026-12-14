'use client'

import { useState } from 'react'
import axios from 'axios'
import EmailBar from './components/EmailBar'
import FlightList from './components/FlightList'
import HotelList from './components/HotelList'
import Reply from './components/Reply'
import WeatherCard from './components/WeatherCard'
import { weatherCards } from '../lib/trip'
import type { Search } from './types'

interface QueryResponse {
  thread_id: string
  response: string
  searches?: Search[]
}

const EXAMPLES = ['Weekend in Goa from Mumbai', 'Cheapest Delhi to Pune flight', '4-star hotels in Jaipur']

export default function Home() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<QueryResponse | null>(null)
  const [tab, setTab] = useState<Search['type']>('flights')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const res = await axios.post<QueryResponse>(`${apiUrl}/api/query`, { query })
      setResult(res.data)
      setTab(res.data.searches?.some((s) => s.type === 'flights') === false ? 'hotels' : 'flights')
    } catch (err) {
      setError(`Error: ${err instanceof Error ? err.message : 'Failed to get response'}`)
    } finally {
      setLoading(false)
    }
  }

  const searches = result?.searches ?? []
  const count = (type: Search['type']) =>
    searches.reduce((n, s) => n + (s.type !== type ? 0 : s.type === 'flights' ? s.flights.length : s.hotels.length), 0)
  const tabs = (['flights', 'hotels'] as const).filter((type) => searches.some((s) => s.type === type))

  return (
    <main>
      <h1>Travel Booking Agent</h1>

      <form className="search" onSubmit={handleQuery}>
        <input
          aria-label="Trip request"
          placeholder="Delhi to Bangalore next Friday, 3-star hotel for 2 nights"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={loading}
        />
        <button type="submit" disabled={loading || !query.trim()}>
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {!result && !loading && (
        <div className="chips">
          {EXAMPLES.map((example) => (
            <button type="button" className="secondary" key={example} onClick={() => setQuery(example)}>
              {example}
            </button>
          ))}
        </div>
      )}
      {loading && <p className="muted">Searching flights and hotels. This can take a minute.</p>}
      {error && <p className="error">{error}</p>}

      {result && (
        <div key={result.thread_id} className="results">
          <div className="weather-row">
            {weatherCards(searches).map((spec) => (
              <WeatherCard key={`${spec.place}-${spec.start}`} apiUrl={apiUrl} spec={spec} />
            ))}
          </div>

          {tabs.length > 0 && (
            <div className="tabs">
              {tabs.map((type) => (
                <button type="button" key={type} className="tab" aria-pressed={tab === type} onClick={() => setTab(type)}>
                  {type === 'flights' ? 'Flights' : 'Hotels'} ({count(type)})
                </button>
              ))}
            </div>
          )}

          {searches.map((search, i) =>
            search.type !== tab ? null : search.type === 'flights' ? (
              <FlightList key={i} search={search} />
            ) : (
              <HotelList key={i} search={search} />
            ),
          )}

          <Reply text={result.response} folded={searches.length > 0} />
          <EmailBar apiUrl={apiUrl} threadId={result.thread_id} />
        </div>
      )}
    </main>
  )
}
