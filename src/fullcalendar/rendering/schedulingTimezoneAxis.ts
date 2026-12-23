/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Pure helpers for the second time axis (scheduling time zone) of the day and week view.
// All calendar maths is delegated to the time zones of calendar-js.

import getTimezoneManager from '@/services/timezoneDataProviderService.js'

export interface Day {
	year: number
	month: number
	day: number
}

/** Days shown by a view, `end` is exclusive */
export interface DayRange {
	start: Day
	end: Day
}

interface TimezoneLike {
	offsetForArray(year: number, month: number, day: number, hour: number, minute: number, second: number): number
	toICALJs(): null | { getAllSubcomponents(): Array<{ getFirstPropertyValue(name: string): unknown }> }
}

const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60

/**
 * @param timezoneId IANA identifier
 */
function getZone(timezoneId: string): TimezoneLike {
	return getTimezoneManager().getTimezoneForId(timezoneId) as TimezoneLike
}

/**
 * @param day The day
 * @param offset Number of days to add
 */
function addDays(day: Day, offset: number): Day {
	const date = new Date(Date.UTC(day.year, day.month - 1, day.day + offset))
	return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

/**
 * @param a First day
 * @param b Second day
 */
function compareDays(a: Day, b: Day): number {
	return (a.year - b.year) || (a.month - b.month) || (a.day - b.day)
}

/**
 * @param range The range
 */
function daysInRange(range: DayRange): Day[] {
	const days: Day[] = []
	for (let day = range.start; compareDays(day, range.end) < 0 && days.length < 400; day = addDays(day, 1)) {
		days.push(day)
	}
	return days
}

/**
 * Offset of the scheduling time zone relative to the display time zone in seconds
 * at noon of the given day of the display time zone.
 *
 * @param day Day in the display time zone
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
function offsetDifference(day: Day, displayTzId: string, schedulingTzId: string): number {
	const display = getZone(displayTzId)
	const scheduling = getZone(schedulingTzId)
	const displayOffset = display.offsetForArray(day.year, day.month, day.day, 12, 0, 0)
	// Instant of noon in the display zone, expressed as UTC wall clock
	const utc = new Date(Date.UTC(day.year, day.month - 1, day.day, 12, 0, 0) - displayOffset * 1000)
	const schedulingOffset = scheduling.offsetForArray(
		utc.getUTCFullYear(),
		utc.getUTCMonth() + 1,
		utc.getUTCDate(),
		utc.getUTCHours(),
		utc.getUTCMinutes(),
		0,
	)
	return schedulingOffset - displayOffset
}

/**
 * Wall clock time in the scheduling zone at the given slot of the display zone.
 * Only hours and minutes are returned, the day is intentionally dropped.
 *
 * @param referenceDay Day (in the display zone) the axis is valid for
 * @param slotMinutes Minutes since midnight of the slot in the display zone
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function schedulingWallTime(referenceDay: Day, slotMinutes: number, displayTzId: string, schedulingTzId: string): { hour: number, minute: number } {
	const display = getZone(displayTzId)
	const scheduling = getZone(schedulingTzId)
	const wallMs = Date.UTC(referenceDay.year, referenceDay.month - 1, referenceDay.day, 0, slotMinutes, 0)
	const wall = new Date(wallMs)
	const displayOffset = display.offsetForArray(
		wall.getUTCFullYear(),
		wall.getUTCMonth() + 1,
		wall.getUTCDate(),
		wall.getUTCHours(),
		wall.getUTCMinutes(),
		0,
	)
	const utc = new Date(wallMs - displayOffset * 1000)
	const schedulingOffset = scheduling.offsetForArray(
		utc.getUTCFullYear(),
		utc.getUTCMonth() + 1,
		utc.getUTCDate(),
		utc.getUTCHours(),
		utc.getUTCMinutes(),
		0,
	)
	const target = new Date(utc.getTime() + schedulingOffset * 1000)
	return { hour: target.getUTCHours(), minute: target.getUTCMinutes() }
}

/**
 * The day the second axis is valid for: today in the display zone when it is
 * visible, otherwise the first day of the view.
 *
 * @param range Days of the view
 * @param now Current instant
 * @param displayTzId Display time zone
 */
export function referenceDay(range: DayRange, now: Date, displayTzId: string): Day {
	const today = dayInZone(now, displayTzId)
	if (compareDays(today, range.start) >= 0 && compareDays(today, range.end) < 0) {
		return today
	}
	return range.start
}

/**
 * The calendar day of an instant in a time zone.
 *
 * @param now Instant
 * @param timezoneId IANA identifier
 */
export function dayInZone(now: Date, timezoneId: string): Day {
	const zone = getZone(timezoneId)
	const shifted = new Date(now.getTime() + zone.offsetForArray(
		now.getUTCFullYear(),
		now.getUTCMonth() + 1,
		now.getUTCDate(),
		now.getUTCHours(),
		now.getUTCMinutes(),
		0,
	) * 1000)
	return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() }
}

/**
 * Abbreviation of a time zone as the axis shows it today, unless the user set a label.
 *
 * @param timezoneId IANA identifier
 */
export function todayAbbreviation(timezoneId: string): string {
	return automaticAbbreviation(timezoneId, dayInZone(new Date(), timezoneId))
}

/**
 * First day of the view on which the difference between the zones differs from the
 * one of the reference day (e.g. daylight saving time changes in one zone only).
 *
 * @param range Days of the view
 * @param reference The reference day of the axis
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function offsetChangeInRange(range: DayRange, reference: Day, displayTzId: string, schedulingTzId: string): Day | null {
	const base = offsetDifference(reference, displayTzId, schedulingTzId)
	return daysInRange(range).find((day) => offsetDifference(day, displayTzId, schedulingTzId) !== base) ?? null
}

/**
 * Whether both zones show the same wall clock time on every day of the view.
 *
 * @param range Days of the view
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function sameOffsetInRange(range: DayRange, displayTzId: string, schedulingTzId: string): boolean {
	return daysInRange(range).every((day) => offsetDifference(day, displayTzId, schedulingTzId) === 0)
}

/**
 * Abbreviation of a time zone (e.g. CET) from its VTIMEZONE data, or the offset as fallback.
 *
 * @param timezoneId IANA identifier
 * @param day Day to determine the abbreviation for
 */
function automaticAbbreviation(timezoneId: string, day: Day): string {
	const zone = getZone(timezoneId)
	const offset = zone.offsetForArray(day.year, day.month, day.day, 12, 0, 0)
	// UTC has no VTIMEZONE data
	for (const component of zone.toICALJs()?.getAllSubcomponents() ?? []) {
		const target = component.getFirstPropertyValue('tzoffsetto') as { toSeconds?: () => number } | null
		const name = component.getFirstPropertyValue('tzname')
		if (typeof name === 'string' && target?.toSeconds?.() === offset) {
			return name
		}
	}
	if (offset === 0) {
		return 'UTC'
	}
	return formatUtcOffset(offset)
}

/**
 * Offset to UTC as a label, e.g. UTC+2, UTC+5:30 or UTC-3.
 *
 * @param offsetSeconds Offset in seconds, east of UTC positive
 */
export function formatUtcOffset(offsetSeconds: number): string {
	const totalMinutes = Math.round(Math.abs(offsetSeconds) / SECONDS_PER_MINUTE)
	const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR)
	const minutes = totalMinutes % MINUTES_PER_HOUR
	const sign = offsetSeconds < 0 ? '-' : '+'
	return 'UTC' + sign + hours + (minutes ? ':' + String(minutes).padStart(2, '0') : '')
}

/**
 * Label above an axis: the custom label of the zone, otherwise its abbreviation.
 *
 * @param timezoneId IANA identifier
 * @param day Day the label is valid for
 * @param labels Custom labels by time zone
 */
export function axisLabel(timezoneId: string, day: Day, labels: Record<string, string>): string {
	return labels[timezoneId] || automaticAbbreviation(timezoneId, day)
}
