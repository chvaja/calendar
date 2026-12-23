/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Logic behind the second time axis: wall clock conversion across offsets, daylight
// saving time, half hour zones, and when the axis is shown. Uses the real zone data.

import { describe, expect, it } from 'vitest'
import {
	axisLabel,
	formatUtcOffset,
	offsetChangeInRange,
	referenceDay,
	sameOffsetInRange,
	schedulingWallTime,
} from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

const day = (year: number, month: number, d: number) => ({ year, month, day: d })
function wall(referenceDayValue: ReturnType<typeof day>, time: string, display: string, scheduling: string) {
	const [h, m] = time.split(':').map(Number)
	const { hour, minute } = schedulingWallTime(referenceDayValue, h * 60 + m, display, scheduling)
	return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

describe('schedulingWallTime', () => {
	it('converts between regular zones', () => {
		expect(wall(day(2027, 1, 15), '10:00', 'Europe/Athens', 'Europe/Prague')).toEqual('09:00')
	})

	it('handles half hour and 45 minute offsets in both seasons', () => {
		expect(wall(day(2027, 1, 15), '08:00', 'Europe/Prague', 'Asia/Kolkata')).toEqual('12:30')
		expect(wall(day(2027, 7, 15), '08:00', 'Europe/Prague', 'Asia/Kolkata')).toEqual('11:30')
		expect(wall(day(2027, 1, 15), '08:00', 'Europe/Prague', 'Asia/Kathmandu')).toEqual('12:45')
		expect(wall(day(2027, 1, 15), '08:00', 'Europe/Prague', 'Australia/Lord_Howe')).toEqual('18:00')
		expect(wall(day(2027, 7, 15), '08:00', 'Europe/Prague', 'Australia/Lord_Howe')).toEqual('16:30')
	})

	it('handles southern hemisphere daylight saving time', () => {
		expect(wall(day(2027, 1, 15), '08:00', 'Europe/Prague', 'Australia/Sydney')).toEqual('18:00')
		expect(wall(day(2027, 7, 15), '08:00', 'Europe/Prague', 'Australia/Sydney')).toEqual('16:00')
	})

	it('drops the day when crossing the date line', () => {
		expect(wall(day(2027, 1, 15), '23:00', 'Europe/Prague', 'Pacific/Auckland')).toEqual('11:00')
	})

	it('follows a daylight saving time change inside the day', () => {
		// Prague switches to summer time on 28 March 2027 at 02:00, UTC does not
		expect(wall(day(2027, 3, 28), '01:00', 'Europe/Prague', 'UTC')).toEqual('00:00')
		expect(wall(day(2027, 3, 28), '03:00', 'Europe/Prague', 'UTC')).toEqual('01:00')
	})
})

describe('sameOffsetInRange', () => {
	const week = { start: day(2027, 1, 11), end: day(2027, 1, 18) }

	it('hides the axis for zones with the same offset all week', () => {
		expect(sameOffsetInRange(week, 'Europe/Prague', 'Europe/Berlin')).toBe(true)
	})

	it('shows the axis for zones with a different offset', () => {
		expect(sameOffsetInRange(week, 'Europe/Prague', 'Europe/London')).toBe(false)
	})
})

describe('offsetChangeInRange', () => {
	it('finds the day on which only one zone changes its offset', () => {
		const week = { start: day(2027, 3, 8), end: day(2027, 3, 15) }
		// US summer time starts on 14 March 2027, Europe on 28 March
		expect(offsetChangeInRange(week, day(2027, 3, 9), 'America/New_York', 'Europe/Prague')).toEqual(day(2027, 3, 14))
	})

	it('returns null without a change, with a simultaneous change, or when the change is just after the view', () => {
		expect(offsetChangeInRange({ start: day(2027, 1, 11), end: day(2027, 1, 18) }, day(2027, 1, 11), 'America/New_York', 'Europe/Prague')).toBeNull()
		expect(offsetChangeInRange({ start: day(2027, 3, 22), end: day(2027, 3, 29) }, day(2027, 3, 22), 'Europe/Athens', 'Europe/Prague')).toBeNull()
		expect(offsetChangeInRange({ start: day(2027, 3, 8), end: day(2027, 3, 14) }, day(2027, 3, 8), 'America/New_York', 'Europe/Prague')).toBeNull()
	})
})

describe('referenceDay', () => {
	const week = { start: day(2027, 1, 11), end: day(2027, 1, 18) }

	it('is today when it is in the view, otherwise the first day', () => {
		expect(referenceDay(week, new Date('2027-01-13T12:00:00Z'), 'Europe/Prague')).toEqual(day(2027, 1, 13))
		expect(referenceDay(week, new Date('2027-02-13T12:00:00Z'), 'Europe/Prague')).toEqual(day(2027, 1, 11))
	})

	it('takes today in the display zone, not in UTC', () => {
		// 23:30 UTC on the 13th is already the 14th in Auckland (UTC+13)
		expect(referenceDay(week, new Date('2027-01-13T23:30:00Z'), 'Pacific/Auckland')).toEqual(day(2027, 1, 14))
		expect(referenceDay(week, new Date('2027-01-13T23:30:00Z'), 'America/New_York')).toEqual(day(2027, 1, 13))
	})
})

describe('axisLabel', () => {
	it('uses the abbreviation of the zone by season and prefers a custom label', () => {
		expect(axisLabel('Europe/Prague', day(2027, 1, 15), {})).toEqual('CET')
		expect(axisLabel('Europe/Prague', day(2027, 7, 15), {})).toEqual('CEST')
		expect(axisLabel('Europe/Prague', day(2027, 7, 15), { 'Europe/Prague': 'CZ' })).toEqual('CZ')
		expect(axisLabel('Europe/Prague', day(2027, 7, 15), { 'Europe/Athens': 'GR' })).toEqual('CEST')
	})

	it('labels UTC, which has no time zone data', () => {
		expect(axisLabel('UTC', day(2027, 1, 15), {})).toEqual('UTC')
	})
})

describe('formatUtcOffset', () => {
	it('writes whole hours without minutes', () => {
		expect(formatUtcOffset(2 * 3600)).toEqual('UTC+2')
		expect(formatUtcOffset(-3 * 3600)).toEqual('UTC-3')
	})

	it('writes half-hour and 45-minute offsets as hours and minutes', () => {
		expect(formatUtcOffset(5.5 * 3600)).toEqual('UTC+5:30')
		expect(formatUtcOffset(5.75 * 3600)).toEqual('UTC+5:45')
		expect(formatUtcOffset(-9.5 * 3600)).toEqual('UTC-9:30')
		expect(formatUtcOffset(-0.5 * 3600)).toEqual('UTC-0:30')
	})
})
