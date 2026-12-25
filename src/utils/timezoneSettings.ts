/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { dayInZone, schedulingWallTime } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

const EXAMPLE_MEETING_MINUTES = 9 * 60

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
 * Where a 9:00 meeting of the work time zone lands in the display time zone today,
 * null when both zones show the same time.
 *
 * @param options The options
 * @param options.now Current instant
 * @param options.displayTimezone Time zone the calendar is shown in
 * @param options.workTimezone Work time zone
 * @param options.locale Locale of the time format
 */
export function meetingExample({ now, displayTimezone, workTimezone, locale }: MeetingExampleOptions): MeetingExample | null {
	const { hour, minute } = schedulingWallTime(dayInZone(now, workTimezone), EXAMPLE_MEETING_MINUTES, workTimezone, displayTimezone)
	if (hour * 60 + minute === EXAMPLE_MEETING_MINUTES) {
		return null
	}
	const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })
	return {
		workTime: timeFormat.format(new Date(2000, 0, 1, 0, EXAMPLE_MEETING_MINUTES)),
		localTime: timeFormat.format(new Date(2000, 0, 1, hour, minute)),
	}
}
