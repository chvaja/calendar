/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { DateTimeValue, DurationValue } from '@nextcloud/calendar-js'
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

const SECONDS_PER_DAY = 24 * 60 * 60
const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60
const NOON = 12

/**
 * @param timezoneId IANA identifier
 */
export function isKnownZone(timezoneId: string): boolean {
	return !!getTimezoneManager().getTimezoneForId(timezoneId)
}

/**
 * @param timezoneId IANA identifier
 */
function getZone(timezoneId: string) {
	const zone = getTimezoneManager().getTimezoneForId(timezoneId)
	if (!zone) {
		throw new Error(`Unknown time zone ${timezoneId}`)
	}
	return zone
}

const toDate = (day: Day) => DateTimeValue.fromData({ ...day, isDate: true })

/**
 * @param day Day in the time zone
 * @param hour Hour in the time zone
 * @param minute Minute in the time zone
 * @param timezoneId IANA identifier
 */
function wallClockAt(day: Day, hour: number, minute: number, timezoneId: string) {
	return DateTimeValue.fromData({ ...day, hour, minute }, getZone(timezoneId))
}

/**
 * Offset of the scheduling zone relative to the display zone in seconds at noon of a day of the display zone.
 *
 * @param day Day in the display time zone
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function offsetDifference(day: Day, displayTzId: string, schedulingTzId: string): number {
	const noon = wallClockAt(day, NOON, 0, displayTzId)
	return noon.getInTimezone(getZone(schedulingTzId)).utcOffset() - noon.utcOffset()
}

/**
 * Wall clock time in the scheduling zone at a slot of the display zone, without the day.
 *
 * @param referenceDay Day in the display zone
 * @param hour Hour of the slot in the display zone
 * @param minute Minute of the slot in the display zone
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function schedulingWallTime(referenceDay: Day, hour: number, minute: number, displayTzId: string, schedulingTzId: string): { hour: number, minute: number } {
	const time = wallClockAt(referenceDay, hour, minute, displayTzId).getInTimezone(getZone(schedulingTzId))
	return { hour: time.hour, minute: time.minute }
}

/**
 * Today in the display zone when the view shows it, otherwise the first day of the view.
 *
 * @param range Days of the view
 * @param now Current instant
 * @param displayTzId Display time zone
 */
export function referenceDay(range: DayRange, now: Date, displayTzId: string): Day {
	const today = dayInZone(now, displayTzId)
	const isInRange = toDate(today).compare(toDate(range.start)) >= 0 && toDate(today).compare(toDate(range.end)) < 0
	return isInRange ? today : range.start
}

/**
 * @param now Instant
 * @param timezoneId IANA identifier
 */
export function dayInZone(now: Date, timezoneId: string): Day {
	const { year, month, day } = DateTimeValue.fromJSDate(now, true).getInTimezone(getZone(timezoneId))
	return { year, month, day }
}

/**
 * @param timezoneId IANA identifier
 */
export function todayAbbreviation(timezoneId: string): string {
	return isKnownZone(timezoneId) ? automaticAbbreviation(timezoneId, dayInZone(new Date(), timezoneId)) : ''
}

/**
 * First day of the view on which the difference between the zones differs from the one of the reference day.
 *
 * @param range Days of the view
 * @param reference The reference day of the axis
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function offsetChangeInRange(range: DayRange, reference: Day, displayTzId: string, schedulingTzId: string): Day | null {
	const base = offsetDifference(reference, displayTzId, schedulingTzId)
	const last = toDate(range.end)
	for (const date = toDate(range.start); date.compare(last) < 0; date.addDuration(DurationValue.fromSeconds(SECONDS_PER_DAY))) {
		const day = { year: date.year, month: date.month, day: date.day }
		if (offsetDifference(day, displayTzId, schedulingTzId) !== base) {
			return day
		}
	}
	return null
}

/**
 * Abbreviation (e.g. CET) from the VTIMEZONE data, the offset as fallback.
 *
 * @param timezoneId IANA identifier
 * @param day Day to determine the abbreviation for
 */
function automaticAbbreviation(timezoneId: string, day: Day): string {
	const offset = wallClockAt(day, NOON, 0, timezoneId).utcOffset()
	// UTC has no VTIMEZONE data
	for (const component of getZone(timezoneId).toICALJs()?.getAllSubcomponents() ?? []) {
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
 * @param timezoneId IANA identifier
 * @param day Day the label is valid for
 * @param labels Custom labels by time zone
 */
export function axisLabel(timezoneId: string, day: Day, labels: Record<string, string>): string {
	return labels[timezoneId] || automaticAbbreviation(timezoneId, day)
}
