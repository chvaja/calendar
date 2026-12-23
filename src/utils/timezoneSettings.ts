/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { dayInZone, schedulingWallTime } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

export type TimezoneMode = 'one' | 'two'

const AUTOMATIC = 'automatic'
const EXAMPLE_MEETING_MINUTES = 9 * 60

/**
 * One time zone means the scheduling zone follows the display zone.
 *
 * @param schedulingTimezone Stored scheduling time zone: "automatic" or an IANA identifier
 */
export function timezoneModeOf(schedulingTimezone: string | null | undefined): TimezoneMode {
	return !schedulingTimezone || schedulingTimezone === AUTOMATIC ? 'one' : 'two'
}

/**
 * Value to store for a mode. Two time zones start with the zone the calendar is shown in.
 *
 * @param mode Chosen mode
 * @param resolvedDisplayTimezone Time zone the calendar is shown in right now
 */
export function schedulingTimezoneForMode(mode: TimezoneMode, resolvedDisplayTimezone: string): string {
	return mode === 'one' ? AUTOMATIC : resolvedDisplayTimezone
}

/**
 * Readable place name of an IANA identifier, e.g. "America/New_York" gives "New York".
 *
 * @param timezoneId IANA identifier
 */
export function timezoneCity(timezoneId: string): string {
	return (timezoneId.split('/').pop() ?? timezoneId).replaceAll('_', ' ')
}

export interface MeetingExample {
	workTime: string
	workCity: string
	localCity: string
	localTime: string
}

interface MeetingExampleOptions {
	now: Date
	displayTimezone: string
	workTimezone: string
	locale?: string
}

/**
 * Where a 9:00 meeting of the work time zone lands in the display time zone today,
 * or null when both zones show the same time today.
 *
 * @param options The options
 * @param options.now Current instant
 * @param options.displayTimezone Time zone the calendar is shown in
 * @param options.workTimezone Work time zone
 * @param options.locale Locale of the time format
 */
export function meetingExample({ now, displayTimezone, workTimezone, locale }: MeetingExampleOptions): MeetingExample | null {
	const today = dayInZone(now, workTimezone)
	const { hour, minute } = schedulingWallTime(today, EXAMPLE_MEETING_MINUTES, workTimezone, displayTimezone)
	if (hour * 60 + minute === EXAMPLE_MEETING_MINUTES) {
		return null
	}
	const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })
	return {
		workTime: timeFormat.format(new Date(2000, 0, 1, 0, EXAMPLE_MEETING_MINUTES)),
		workCity: timezoneCity(workTimezone),
		localCity: timezoneCity(displayTimezone),
		localTime: timeFormat.format(new Date(2000, 0, 1, hour, minute)),
	}
}
