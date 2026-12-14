import { cheapestIndex, clock, duration, inr, shortDate } from '../../lib/format'
import type { FlightSearch } from '../types'

export default function FlightList({ search }: { search: FlightSearch }) {
  const cheapest = cheapestIndex(search.flights.map((f) => f.price))

  return (
    <section>
      <h2>
        {search.from} to {search.to}
      </h2>
      <p className="muted">
        {shortDate(search.outbound_date)}
        {search.return_date && ` – ${shortDate(search.return_date)}`} · {search.travellers}{' '}
        {search.travellers === 1 ? 'traveller' : 'travellers'}
        {search.return_date && ' · times shown are for the outbound flight'}
      </p>
      {!search.ok && <p className="error">Flight search failed</p>}
      {search.ok && search.flights.length === 0 && <p className="muted">No flights found</p>}
      {search.flights.map((f, i) => (
        <div className="row" key={`${f.flight_number}-${i}`}>
          <div className="row-main">
            <strong>{f.airline}</strong>
            <span className="muted">
              {f.flight_number} · {f.stops === 0 ? 'Non-stop' : `${f.stops} stop${f.stops > 1 ? 's' : ''}`}
              {i === cheapest && <em className="badge">Cheapest</em>}
            </span>
          </div>
          <div className="row-mid">
            {clock(f.depart_time)} – {clock(f.arrive_time)}
            <span className="muted">{duration(f.duration_min)}</span>
          </div>
          <div className="row-price">{inr(f.price)}</div>
        </div>
      ))}
    </section>
  )
}
