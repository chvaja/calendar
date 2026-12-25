/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { dayInZone, isKnownZone, schedulingWallTime } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

const EXAMPLE_MEETING_HOUR = 9

export interface MeetingExample {
	workTime: string
	localTime: string
}

interface MeetingExampleOptions {
	now: Date
	displayTimezone: string
	workTimezone: string
	locale?: string
}

/**
 * Where a 9:00 meeting of the work zone lands in the display zone today,
 * null when both zones show the same time or one of them is unknown.
 *
 * @param options The options
 * @param options.now Current instant
 * @param options.displayTimezone Time zone the calendar is shown in
 * @param options.workTimezone Work time zone
 * @param options.locale Locale of the time format
 */
export function meetingExample({ now, displayTimezone, workTimezone, locale }: MeetingExampleOptions): MeetingExample | null {
	if (!isKnownZone(displayTimezone) || !isKnownZone(workTimezone)) {
		return null
	}
	const { hour, minute } = schedulingWallTime(dayInZone(now, workTimezone), EXAMPLE_MEETING_HOUR, 0, workTimezone, displayTimezone)
	if (hour === EXAMPLE_MEETING_HOUR && minute === 0) {
		return null
	}
	const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })
	return {
		workTime: timeFormat.format(new Date(2000, 0, 1, EXAMPLE_MEETING_HOUR)),
		localTime: timeFormat.format(new Date(2000, 0, 1, hour, minute)),
	}
}
