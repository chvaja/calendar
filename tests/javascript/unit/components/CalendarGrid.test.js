/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import CalendarGrid from '@/components/CalendarGrid.vue'
import useCalendarsStore from '@/store/calendars.js'

/**
 * Mounts the grid as a widget, which skips the router setup
 */
function mountGrid() {
	return shallowMount(CalendarGrid, {
		props: {
			isWidget: true,
			isAuthenticatedUser: true,
		},
	})
}

describe('components/CalendarGrid', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('colors events without a calendar like the calendar new events are created in', () => {
		const calendarsStore = useCalendarsStore()
		calendarsStore.calendars = [
			{ id: 'read-only', color: '#ff0000', order: 0, supportsEvents: true, readOnly: true },
			{ id: 'tasks', color: '#00ff00', order: 1, supportsEvents: false, readOnly: false },
			{ id: 'work', color: '#0000ff', order: 3, supportsEvents: true, readOnly: false },
			{ id: 'personal', color: '#0082c9', order: 2, supportsEvents: true, readOnly: false },
		]

		const wrapper = mountGrid()

		expect(wrapper.vm.options.eventColor).toBe('#0082c9')
	})

	it('leaves the theme color when there is no writable calendar', () => {
		const wrapper = mountGrid()

		expect(wrapper.vm.options.eventColor).toBeUndefined()
	})

	describe('second time axis', () => {
		const gridThis = (overrides = {}) => ({
			isWidget: false,
			timezoneId: 'Europe/Athens',
			schedulingTimezoneId: 'Europe/Prague',
			timezoneLabels: {},
			viewRange: { start: { year: 2027, month: 1, day: 11 }, end: { year: 2027, month: 1, day: 18 } },
			...overrides,
		})

		it('computes the time of the scheduling time zone for a slot', () => {
			const hooks = CalendarGrid.computed.schedulingAxisHooks.call(gridThis())

			const content = hooks.slotLabelContent({ time: { milliseconds: 10 * 3600 * 1000 }, text: '10:00' })

			expect(content.domNodes.map((node) => node.textContent)).toEqual([expect.stringMatching(/^9:00/), '10:00'])
		})

		it('has no hooks in the widget, without a scheduling time zone or before the view is known', () => {
			expect(CalendarGrid.computed.schedulingAxisHooks.call(gridThis({ isWidget: true }))).toBeNull()
			expect(CalendarGrid.computed.schedulingAxisHooks.call(gridThis({ schedulingTimezoneId: null }))).toBeNull()
			expect(CalendarGrid.computed.schedulingAxisHooks.call(gridThis({ viewRange: null }))).toBeNull()
		})

		it('keeps the views of the date formatting config and adds no hooks to the widget', () => {
			const wrapper = mountGrid()

			expect(wrapper.vm.options.views).toBeDefined()
			expect(wrapper.vm.options.slotLabelContent).toBeUndefined()
		})
	})
})
