'use client'

import { useState } from 'react'
import axios from 'axios'
import EmailBar from './components/EmailBar'
import FlightTable from './components/FlightTable'
import HotelList from './components/HotelList'
import Reply from './components/Reply'
import WeatherCard from './components/WeatherCard'
import { shortDate } from '../lib/format'
import { weatherCards } from '../lib/trip'
import type { FlightSearch, HotelSearch, Search } from './types'

interface QueryResponse {
  thread_id: string
  response: string
  searches?: Search[]
}

const EXAMPLES = ['Weekend in Goa from Mumbai', 'Cheapest Delhi to Pune in December']

export default function Home() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<QueryResponse | null>(null)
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
    } catch (err) {
      setError(`Error: ${err instanceof Error ? err.message : 'Failed to get response'}`)
    } finally {
      setLoading(false)
    }
  }

  const searches = result?.searches ?? []
  const flights = searches.filter((s): s is FlightSearch => s.type === 'flights')
  const hotels = searches.filter((s): s is HotelSearch => s.type === 'hotels')
  const trip = flights.find((s) => s.ok) ?? flights[0]

  return (
    <div className="desk">
      <aside>
        <h1>Travel Booking Agent</h1>
        <form onSubmit={handleQuery}>
          <label htmlFor="query">Ask</label>
          <textarea
            id="query"
            placeholder="Flights from Delhi to Bangalore next Friday, 3-star hotels for 2 nights"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (!loading) e.currentTarget.form?.requestSubmit()
              }
            }}
            disabled={loading}
          />
          <button type="submit" disabled={loading || !query.trim()}>
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>
        <p className="label">Try</p>
        <div className="chips">
          {EXAMPLES.map((example) => (
            <button type="button" className="chip" key={example} onClick={() => setQuery(example)}>
              {example}
            </button>
          ))}
        </div>
      </aside>

      <main>
        <div className="content">
          {!result && !loading && !error && (
            <div className="empty">
              <h2>Where are you going?</h2>
              <p>Say the cities, dates and hotel rating. Flights, stays and weather show up here.</p>
            </div>
          )}
          {loading && <p className="panel">Searching flights and hotels. This can take a minute.</p>}
          {error && <p className="panel error">{error}</p>}

          {result && (
            <div key={result.thread_id} className="results">
              <div className="weather-row">
                {weatherCards(searches).map((spec) => (
                  <WeatherCard key={`${spec.place}-${spec.start}`} apiUrl={apiUrl} spec={spec} />
                ))}
              </div>

              {trip && (
                <header>
                  <div className="route">
                    <span>{trip.from}</span>
                    <i aria-hidden="true" />
                    <span>{trip.to}</span>
                  </div>
                  <p className="meta">
                    {shortDate(trip.outbound_date)}
                    {trip.return_date && ` – ${shortDate(trip.return_date)}`} {trip.outbound_date?.slice(0, 4)} ·{' '}
                    {trip.travellers} {trip.travellers === 1 ? 'traveller' : 'travellers'} ·{' '}
                    {trip.return_date ? 'round trip' : 'one way'}
                  </p>
                </header>
              )}

              {flights.map((search, i) => (
                <FlightTable key={i} search={search} showRoute={flights.length > 1} />
              ))}
              {hotels.map((search, i) => (
                <HotelList key={i} search={search} />
              ))}

              <Reply text={result.response} folded={searches.length > 0} />
            </div>
          )}
        </div>
        {result && <EmailBar key={result.thread_id} apiUrl={apiUrl} threadId={result.thread_id} />}
      </main>
    </div>
  )
}
