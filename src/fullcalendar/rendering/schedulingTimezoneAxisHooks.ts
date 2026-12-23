/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// FullCalendar content hooks that add the second (scheduling time zone) axis to the
// day and week view. Content is built from text nodes only, labels are user input.

import type { Day, DayRange } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

import {
	axisLabel,
	offsetChangeInRange,
	referenceDay,
	sameOffsetInRange,
	schedulingWallTime,
} from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

interface HookOptions {
	displayTz: string
	schedulingTz: string
	range: DayRange
	now: Date
	labels: Record<string, string>
	locale?: string
	/** Text of the marker telling the offset changes on a day, gets the formatted day */
	changeHint: (formattedDay: string) => string
}

export interface SchedulingAxisHooks {
	slotLabelContent: (arg: { time: { milliseconds: number }, text: string }) => { domNodes: Node[] }
	allDayContent: (arg: { text: string }) => { domNodes: Node[] }
}

/**
 * @param text Text of the element
 * @param className Class of the element
 */
function span(text: string, className: string): HTMLSpanElement {
	const element = document.createElement('span')
	element.className = className
	element.textContent = text
	return element
}

/**
 * Hooks for the second axis, or null when no second axis is needed
 * (the zones show the same time in the whole view).
 *
 * @param options The options
 */
export function createSchedulingAxisHooks(options: HookOptions): SchedulingAxisHooks | null {
	const { displayTz, schedulingTz, range, now, labels, locale, changeHint } = options
	if (sameOffsetInRange(range, displayTz, schedulingTz)) {
		return null
	}

	const reference = referenceDay(range, now, displayTz)
	const change = offsetChangeInRange(range, reference, displayTz, schedulingTz)
	const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })

	return {
		slotLabelContent: ({ time, text }) => {
			const { hour, minute } = schedulingWallTime(reference, Math.round(time.milliseconds / 60000), displayTz, schedulingTz)
			return {
				domNodes: [
					span(timeFormat.format(new Date(2000, 0, 1, hour, minute)), 'scheduling-axis__time scheduling-axis__time--scheduling'),
					span(text, 'scheduling-axis__time'),
				],
			}
		},
		allDayContent: ({ text }) => {
			const schedulingLabel = span(axisLabel(schedulingTz, reference, labels), 'scheduling-axis__label')
			if (change) {
				schedulingLabel.append(span('*', 'scheduling-axis__change'))
				schedulingLabel.title = changeHint(formatDay(change, locale))
			}
			return {
				domNodes: [
					schedulingLabel,
					span(axisLabel(displayTz, reference, labels), 'scheduling-axis__label'),
					span(text, 'scheduling-axis__all-day'),
				],
			}
		},
	}
}

/**
 * @param day The day
 * @param locale Locale of the text
 */
function formatDay(day: Day, locale?: string): string {
	return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', timeZone: 'UTC' })
		.format(new Date(Date.UTC(day.year, day.month - 1, day.day)))
}
