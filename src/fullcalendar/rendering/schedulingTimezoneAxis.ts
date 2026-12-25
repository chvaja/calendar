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
const MAX_DAYS_IN_VIEW = 400

const NOON_MINUTES = 12 * MINUTES_PER_HOUR

const getZone = (timezoneId: string) => getTimezoneManager().getTimezoneForId(timezoneId)!

const toDate = (day: Day) => DateTimeValue.fromData({ ...day, isDate: true })

const toDay = ({ year, month, day }: DateTimeValue): Day => ({ year, month, day })

/**
 * @param day Day in the time zone
 * @param minutes Minutes since midnight
 * @param timezoneId IANA identifier
 */
function wallClockAt(day: Day, minutes: number, timezoneId: string) {
	return DateTimeValue.fromData(
		{ ...day, hour: Math.floor(minutes / MINUTES_PER_HOUR), minute: minutes % MINUTES_PER_HOUR },
		getZone(timezoneId),
	)
}

/**
 * @param range Days of the view
 */
function daysInRange(range: DayRange): Day[] {
	const days: Day[] = []
	const last = toDate(range.end)
	for (const day = toDate(range.start); day.compare(last) < 0 && days.length < MAX_DAYS_IN_VIEW; day.addDuration(DurationValue.fromSeconds(SECONDS_PER_DAY))) {
		days.push(toDay(day))
	}
	return days
}

/**
 * Offset of the scheduling zone relative to the display zone in seconds at noon of a day of the display zone.
 *
 * @param day Day in the display time zone
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
function offsetDifference(day: Day, displayTzId: string, schedulingTzId: string) {
	const noon = wallClockAt(day, NOON_MINUTES, displayTzId)
	return noon.getInTimezone(getZone(schedulingTzId)).utcOffset() - noon.utcOffset()
}

/**
 * Wall clock time in the scheduling zone at the given slot of the display zone.
 * The day is intentionally dropped.
 *
 * @param referenceDay Day (in the display zone) the axis is valid for
 * @param slotMinutes Minutes since midnight of the slot in the display zone
 * @param displayTzId Display time zone
 * @param schedulingTzId Scheduling time zone
 */
export function schedulingWallTime(referenceDay: Day, slotMinutes: number, displayTzId: string, schedulingTzId: string): { hour: number, minute: number } {
	const { hour, minute } = wallClockAt(referenceDay, slotMinutes, displayTzId).getInTimezone(getZone(schedulingTzId))
	return { hour, minute }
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
	const isInRange = toDate(today).compare(toDate(range.start)) >= 0 && toDate(today).compare(toDate(range.end)) < 0
	return isInRange ? today : range.start
}

/**
 * The calendar day of an instant in a time zone.
 *
 * @param now Instant
 * @param timezoneId IANA identifier
 */
export function dayInZone(now: Date, timezoneId: string): Day {
	return toDay(DateTimeValue.fromJSDate(now, true).getInTimezone(getZone(timezoneId)))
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
	const offset = wallClockAt(day, NOON_MINUTES, timezoneId).utcOffset()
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
