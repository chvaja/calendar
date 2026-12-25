/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Day, DayRange } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'

import {
	axisLabel,
	isKnownZone,
	offsetChangeInRange,
	offsetDifference,
	referenceDay,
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
 * @param options The options
 */
export function createSchedulingAxisHooks(options: HookOptions): SchedulingAxisHooks | null {
	const { displayTz, schedulingTz, range, now, labels, locale, changeHint } = options
	if (!isKnownZone(displayTz) || !isKnownZone(schedulingTz)) {
		return null
	}

	const reference = referenceDay(range, now, displayTz)
	const change = offsetChangeInRange(range, reference, displayTz, schedulingTz)
	if (!change && offsetDifference(reference, displayTz, schedulingTz) === 0) {
		return null
	}
	const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })

	return {
		slotLabelContent: ({ time, text }) => {
			const slotMinutes = Math.round(time.milliseconds / 60000)
			const { hour, minute } = schedulingWallTime(reference, Math.floor(slotMinutes / 60), slotMinutes % 60, displayTz, schedulingTz)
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
				const hint = changeHint(formatDay(change, locale))
				const marker = Object.assign(document.createElement('span'), { textContent: '*', title: hint })
				marker.setAttribute('role', 'img')
				marker.setAttribute('aria-label', hint)
				schedulingLabel.append(marker)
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
