import { hotelLabel, inr, shortDate } from '../../lib/format'
import type { HotelSearch } from '../types'

export default function HotelList({ search }: { search: HotelSearch }) {
  return (
    <section>
      <div className="section-head">
        <h2>{search.hotel_class ? `Hotels, ${search.hotel_class}-star` : 'Hotels'}</h2>
        {search.ok && <span>{search.hotels.length} found</span>}
      </div>
      <p className="note above">
        {search.location} · {shortDate(search.check_in)} – {shortDate(search.check_out)}
      </p>
      {!search.ok && <p className="panel error">Hotel search failed</p>}
      {search.ok && search.hotels.length === 0 && <p className="panel">No hotels found</p>}
      {search.hotels.length > 0 && (
        <ul className="panel hotels">
          {search.hotels.map((h, i) => (
            <li key={`${h.name}-${i}`}>
              <div>
                <strong>{h.name}</strong>
                <small>
                  {h.rating != null && `${h.rating} ★`}
                  {h.reviews != null && ` from ${h.reviews.toLocaleString('en-IN')} reviews`}
                </small>
                {h.price_per_night != null && <small className="good">{hotelLabel(h.price_per_night)}</small>}
              </div>
              {h.price_per_night != null ? (
                <div className="right">
                  <span className="price num">{inr(h.price_per_night)}</span> / night
                  {h.total_price != null && <small>{inr(h.total_price)} total</small>}
                </div>
              ) : (
                <div className="right warn">{hotelLabel(null)}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
