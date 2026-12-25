/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from 'vitest'
import { createSchedulingAxisHooks } from '@/fullcalendar/rendering/schedulingTimezoneAxisHooks.ts'

const options = {
	displayTz: 'Europe/Athens',
	schedulingTz: 'Europe/Prague',
	range: { start: { year: 2027, month: 1, day: 11 }, end: { year: 2027, month: 1, day: 18 } },
	now: new Date('2027-01-13T12:00:00Z'),
	labels: {},
	locale: 'en-GB',
	changeHint: (day: string) => `changes ${day}`,
}

describe('createSchedulingAxisHooks', () => {
	it('has no hooks when the zones show the same time all week', () => {
		expect(createSchedulingAxisHooks({ ...options, displayTz: 'Europe/Prague', schedulingTz: 'Europe/Berlin' })).toBeNull()
	})

	it('has no hooks for an unknown time zone', () => {
		expect(createSchedulingAxisHooks({ ...options, schedulingTz: 'Foo/Bar' })).toBeNull()
	})
})
