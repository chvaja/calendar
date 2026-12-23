/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Hook output of the second axis: computed values, no HTML injection from user labels,
// and no hooks when both zones show the same time.

import { describe, expect, it } from 'vitest'
import { createSchedulingAxisHooks } from '@/fullcalendar/rendering/schedulingTimezoneAxisHooks.ts'

const week = { start: { year: 2027, month: 1, day: 11 }, end: { year: 2027, month: 1, day: 18 } }
const options = {
	displayTz: 'Europe/Athens',
	schedulingTz: 'Europe/Prague',
	range: week,
	now: new Date('2027-01-13T12:00:00Z'),
	labels: {},
	locale: 'en-GB',
	changeHint: (day: string) => `changes ${day}`,
}
const texts = (content: { domNodes: Node[] }) => content.domNodes.map((node) => node.textContent)

describe('createSchedulingAxisHooks', () => {
	it('puts the computed scheduling time before the display time in a slot', () => {
		const hooks = createSchedulingAxisHooks(options)!

		expect(texts(hooks.slotLabelContent({ time: { milliseconds: 10 * 3600 * 1000 }, text: '10:00' }))).toEqual(['9:00', '10:00'])
	})

	it('has no hooks when the zones show the same time', () => {
		expect(createSchedulingAxisHooks({ ...options, displayTz: 'Europe/Prague', schedulingTz: 'Europe/Berlin' })).toBeNull()
	})

	it('renders a label as text, never as markup', () => {
		const hooks = createSchedulingAxisHooks({ ...options, labels: { 'Europe/Prague': '<b>x</b>' } })!

		const nodes = hooks.allDayContent().domNodes as HTMLElement[]

		expect(nodes[0].textContent).toEqual('<b>x</b>')
		expect(nodes[0].querySelector('b')).toBeNull()
	})

	it('fills the all-day cell with the two labels only, no all-day text', () => {
		const hooks = createSchedulingAxisHooks({ ...options, labels: { 'Europe/Prague': 'PRG', 'Europe/Athens': 'ATH' } })!

		expect(texts(hooks.allDayContent())).toEqual(['PRG', 'ATH'])
	})

	it('marks the label when only one zone changes its offset in the week', () => {
		const hooks = createSchedulingAxisHooks({
			...options,
			displayTz: 'America/New_York',
			range: { start: { year: 2027, month: 3, day: 8 }, end: { year: 2027, month: 3, day: 15 } },
			now: new Date('2027-03-09T12:00:00Z'),
		})!

		const [scheduling] = hooks.allDayContent().domNodes as HTMLElement[]

		expect(scheduling.title).toEqual('changes 14/03')
	})
})
