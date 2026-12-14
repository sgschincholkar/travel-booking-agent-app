'use client'

import { useEffect, useState } from 'react'
import axios from 'axios'
import { clock, headline, shortDate, weatherAt } from '../../lib/format'
import type { Weather } from '../types'

export interface CardSpec {
  place: string
  start: string
  end: string
  moment?: { label: string; time: string }
  showDays?: boolean
}

const HOUR = 60 * 60 * 1000
const degrees = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n)}°`)

export default function WeatherCard({ apiUrl, spec }: { apiUrl: string; spec: CardSpec }) {
  const [weather, setWeather] = useState<Weather | null>(null)
  const [updated, setUpdated] = useState('')

  useEffect(() => {
    let live = true
    const load = async () => {
      try {
        const res = await axios.get<Weather>(`${apiUrl}/api/weather`, {
          params: { location: spec.place, start: spec.start, end: spec.end, at: spec.moment?.time.slice(0, 10) },
        })
        if (!live || !res.data.ok) return
        setWeather(res.data)
        setUpdated(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }))
      } catch {
        // Weather is extra: without it the card is left out and results still show.
      }
    }
    load()
    const timer = setInterval(load, HOUR)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [apiUrl, spec.place, spec.start, spec.end, spec.moment?.time])

  const days = weather?.days ?? []
  if (!weather || days.length === 0) return null

  const at = spec.moment ? weatherAt(days, spec.moment.time) : null
  const day = at?.day ?? days[0]
  const main = headline(Boolean(spec.moment), at?.temp ?? null, day.tempmax)

  return (
    <div className="weather">
      <div className="weather-top">
        <div>
          <div className="city">{weather.location}</div>
          <div className="muted">
            {spec.moment
              ? `${spec.moment.label} · ${shortDate(spec.moment.time)}, ${clock(spec.moment.time)}`
              : shortDate(day.date)}
          </div>
          <div className="muted sky">
            {at?.conditions ?? day.conditions} · High {degrees(day.tempmax)} Low {degrees(day.tempmin)}
          </div>
        </div>
        <div className="temp">
          {degrees(main.temp)}
          {main.note && <span className="muted">{main.note}</span>}
        </div>
      </div>
      {spec.showDays && days.length > 1 && (
        <div className="days">
          {days.slice(0, 7).map((d) => (
            <div key={d.date}>
              <span className="muted">{shortDate(d.date)}</span>
              <span>
                {degrees(d.tempmax)} / {degrees(d.tempmin)}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="muted small">
        {day.typical ? 'Typical for these dates' : 'Forecast'} · updated {updated}
      </div>
    </div>
  )
}
