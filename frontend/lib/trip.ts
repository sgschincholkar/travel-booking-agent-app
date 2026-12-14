import { cheapestIndex } from './format.ts'
import type { FlightSearch, HotelSearch, Search } from '../app/types'
import type { CardSpec } from '../app/components/WeatherCard'

/** The later of the two dates, but never more than seven days from the start. */
function later(start: string, end: string | null | undefined) {
  if (!end || end <= start) return start
  const limit = new Date(Date.parse(start) + 6 * 86_400_000).toISOString().slice(0, 10)
  return end < limit ? end : limit
}

export function weatherCards(searches: Search[]): CardSpec[] {
  const trip = searches.find((s): s is FlightSearch => s.type === 'flights' && s.ok && s.flights.length > 0)
  const stay = searches.find((s): s is HotelSearch => s.type === 'hotels' && s.ok)

  if (!trip) {
    if (!stay?.location || !stay.check_in) return []
    return [{ place: stay.location, start: stay.check_in, end: later(stay.check_in, stay.check_out), showDays: true }]
  }

  const flight = trip.flights[Math.max(0, cheapestIndex(trip.flights.map((f) => f.price)))]
  if (!trip.from || !trip.to || !flight.depart_time || !flight.arrive_time) return []

  const takeOff = flight.depart_time.slice(0, 10)
  const landing = flight.arrive_time.slice(0, 10)
  return [
    { place: trip.from, start: takeOff, end: takeOff, moment: { label: 'At take-off', time: flight.depart_time } },
    {
      place: trip.to,
      start: landing,
      end: later(landing, stay?.check_out ?? trip.return_date),
      moment: { label: 'At landing', time: flight.arrive_time },
      showDays: true,
    },
  ]
}
