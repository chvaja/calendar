/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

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
	changeHint: (formattedDay: string) => string
}

export interface SchedulingAxisHooks {
	slotLabelContent: (arg: { time: { milliseconds: number }, text: string }) => { domNodes: Node[] }
	allDayContent: () => { domNodes: Node[] }
}

const span = (text: string) => Object.assign(document.createElement('span'), { className: 'scheduling-axis', textContent: text })

/**
 * Hooks for the second axis, null when both zones show the same time in the whole view.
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
					span(timeFormat.format(new Date(2000, 0, 1, hour, minute))),
					span(text),
				],
			}
		},
		allDayContent: () => {
			const schedulingLabel = span(axisLabel(schedulingTz, reference, labels))
			if (change) {
				schedulingLabel.append('*')
				schedulingLabel.title = changeHint(formatDay(change, locale))
			}
			return {
				domNodes: [
					schedulingLabel,
					span(axisLabel(displayTz, reference, labels)),
				],
			}
		},
	}
}

/**
 * @param day The day
 * @param locale Locale of the text
 */
function formatDay(day: Day, locale?: string) {
	return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', timeZone: 'UTC' })
		.format(new Date(Date.UTC(day.year, day.month - 1, day.day)))
}
