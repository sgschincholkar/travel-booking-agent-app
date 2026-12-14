import assert from 'node:assert/strict'
import { test } from 'node:test'
import { weatherCards } from './trip.ts'
import type { Search } from '../app/types'

const flight = (depart: string, arrive: string, price: number) => ({
  airline: 'A', flight_number: 'A 1', depart_time: depart, arrive_time: arrive, duration_min: 60, stops: 0, price,
})
const flights: Search = { type: 'flights', ok: true, from: 'DEL', to: 'BLR', outbound_date: '2027-01-15',
  return_date: null, travellers: 1, flights: [flight('2027-01-15 17:00', '2027-01-15 20:00', 9000),
    flight('2027-01-15 09:30', '2027-01-15 12:25', 8000)] }
const hotels: Search = { type: 'hotels', ok: true, location: 'Bangalore', check_in: '2027-01-15',
  check_out: '2027-01-17', hotels: [] }

test('flight trip gives take-off and landing cards using the cheapest flight', () => {
  assert.deepEqual(weatherCards([flights, hotels]), [
    { place: 'DEL', start: '2027-01-15', end: '2027-01-15', moment: { label: 'At take-off', time: '2027-01-15 09:30' } },
    { place: 'BLR', start: '2027-01-15', end: '2027-01-17', moment: { label: 'At landing', time: '2027-01-15 12:25' }, showDays: true },
  ])
})

test('hotel only trip gives one card for the stay', () => {
  assert.deepEqual(weatherCards([hotels]), [{ place: 'Bangalore', start: '2027-01-15', end: '2027-01-17', showDays: true }])
})

test('nothing usable gives no cards', () => {
  assert.deepEqual(weatherCards([]), [])
  assert.deepEqual(weatherCards([{ ...flights, ok: false, flights: [] }]), [])
})

test('weather is asked for at most seven days', () => {
  const long = { ...hotels, check_out: '2027-03-01' }
  assert.equal(weatherCards([long])[0].end, '2027-01-21')
})
