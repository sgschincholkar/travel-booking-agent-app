export interface Flight {
  airline: string | null
  flight_number: string | null
  depart_time: string | null
  arrive_time: string | null
  duration_min: number | null
  stops: number
  price: number | null
}

export interface FlightSearch {
  type: 'flights'
  ok: boolean
  from: string | null
  to: string | null
  outbound_date: string | null
  return_date: string | null
  travellers: number
  flights: Flight[]
}

export interface Hotel {
  name: string | null
  rating: number | null
  reviews: number | null
  price_per_night: number | null
  total_price: number | null
  website: string | null
}

export interface HotelSearch {
  type: 'hotels'
  ok: boolean
  location: string | null
  check_in: string | null
  check_out: string | null
  hotel_class?: string | null
  hotels: Hotel[]
}

export type Search = FlightSearch | HotelSearch

export interface WeatherDay {
  date: string
  tempmax: number | null
  tempmin: number | null
  conditions: string | null
  typical: boolean
  hours: { time: string; temp: number | null; conditions: string | null }[]
}

export interface Weather {
  ok: boolean
  location: string
  days?: WeatherDay[]
}
