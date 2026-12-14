import { hotelLabel, inr, shortDate } from '../../lib/format'
import type { HotelSearch } from '../types'

export default function HotelList({ search }: { search: HotelSearch }) {
  return (
    <section>
      <h2>{search.location}</h2>
      <p className="muted">
        {shortDate(search.check_in)} – {shortDate(search.check_out)}
      </p>
      {!search.ok && <p className="error">Hotel search failed</p>}
      {search.ok && search.hotels.length === 0 && <p className="muted">No hotels found</p>}
      {search.hotels.map((h, i) => (
        <div className="row" key={`${h.name}-${i}`}>
          <div className="row-main">
            <strong>{h.name}</strong>
            <span className={h.price_per_night == null ? 'warn' : 'muted'}>{hotelLabel(h.price_per_night)}</span>
          </div>
          <div className="row-mid">
            {h.rating != null && `${h.rating} ★`}
            {h.reviews != null && <span className="muted">{h.reviews.toLocaleString('en-IN')} reviews</span>}
          </div>
          <div className="row-price">
            {inr(h.price_per_night)}
            {h.price_per_night != null && <span className="muted">per night</span>}
            {h.total_price != null && <span className="muted">{inr(h.total_price)} total</span>}
          </div>
        </div>
      ))}
    </section>
  )
}
