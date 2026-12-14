import { cheapestIndex, clock, daysLater, duration, inr } from '../../lib/format'
import type { FlightSearch } from '../types'

export default function FlightTable({ search, showRoute }: { search: FlightSearch; showRoute: boolean }) {
  const cheapest = cheapestIndex(search.flights.map((f) => f.price))

  return (
    <section>
      <div className="section-head">
        <h2>
          Flights
          {showRoute && ` · ${search.from} to ${search.to}, ${search.outbound_date}`}
        </h2>
        {search.ok && <span>{search.flights.length} found</span>}
      </div>
      {!search.ok && <p className="panel error">Flight search failed</p>}
      {search.ok && search.flights.length === 0 && <p className="panel">No flights found</p>}
      {search.flights.length > 0 && (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Airline</th>
                <th scope="col">Departs</th>
                <th scope="col">Arrives</th>
                <th scope="col" className="optional">
                  Duration
                </th>
                <th scope="col" className="right">
                  {search.return_date ? 'Round trip' : 'Price'}
                </th>
              </tr>
            </thead>
            <tbody>
              {search.flights.map((f, i) => (
                <tr key={`${f.flight_number}-${i}`}>
                  <td>
                    <div className="airline">
                      <span className="code" aria-hidden="true">
                        {f.flight_number?.split(' ')[0]}
                      </span>
                      <div>
                        {f.airline}
                        {i === cheapest && <span className="tag">Cheapest</span>}
                        <small>
                          {f.flight_number}
                          {f.stops > 0 && ` · ${f.stops} stop${f.stops > 1 ? 's' : ''}`}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td className="num">{clock(f.depart_time)}</td>
                  <td className="num">
                    {clock(f.arrive_time)}
                    {daysLater(f.depart_time, f.arrive_time) > 0 && <sup>+{daysLater(f.depart_time, f.arrive_time)}</sup>}
                  </td>
                  <td className="num optional">{duration(f.duration_min)}</td>
                  <td className="num right price">{inr(f.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {search.return_date && search.flights.length > 0 && (
        <p className="note">Times shown are for the outbound flight.</p>
      )}
    </section>
  )
}
