import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cheapestIndex, clock, daysLater, duration, headline, hotelLabel, inr, shortDate, weatherAt } from './format.ts'

test('rupees use Indian grouping', () => {
  assert.equal(inr(12500), '₹12,500')
  assert.equal(inr(125000), '₹1,25,000')
  assert.equal(inr(null), '—')
})

test('time and duration', () => {
  assert.equal(clock('2027-01-15 09:30'), '09:30')
  assert.equal(duration(175), '2h 55m')
  assert.equal(shortDate('2027-01-15'), 'Fri 15 Jan')
})

test('cheapest ignores missing prices', () => {
  assert.equal(cheapestIndex([null, 220, 211]), 2)
  assert.equal(cheapestIndex([null]), -1)
  assert.equal(cheapestIndex([]), -1)
})

test('arrival on a later day is counted', () => {
  assert.equal(daysLater('2027-01-15 22:55', '2027-01-16 01:45'), 1)
  assert.equal(daysLater('2027-01-15 09:30', '2027-01-15 12:25'), 0)
  assert.equal(daysLater(null, null), 0)
})

test('hotel labels', () => {
  assert.equal(hotelLabel(3000), 'Price found for your dates')
  assert.equal(hotelLabel(null), 'No price for your dates')
})

test('weather at a flight time uses that day and hour', () => {
  const day = { date: '2027-01-15', tempmax: 20, tempmin: 8, conditions: 'Clear', typical: true,
    hours: [{ time: '09:00', temp: 12, conditions: 'Haze' }] }
  assert.deepEqual(weatherAt([day], '2027-01-15 09:30'), { day, temp: 12, conditions: 'Haze' })
  assert.equal(weatherAt([day], '2027-01-16 09:30'), null)
})

test('a missing hourly reading is labelled as the day high, not passed off as that time', () => {
  assert.deepEqual(headline(true, 12, 20), { temp: 12, note: '' })
  assert.deepEqual(headline(true, null, 20), { temp: 20, note: 'day high' })
  assert.deepEqual(headline(false, null, 20), { temp: 20, note: 'day high' })
})
