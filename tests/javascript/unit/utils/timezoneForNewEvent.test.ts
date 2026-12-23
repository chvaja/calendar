/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from 'vitest'
import { timezoneForNewEvent } from '@/utils/timezoneForNewEvent.ts'

const knownTz = (id: string) => id !== 'Mars/Olympus'

describe('utils/timezoneForNewEvent', () => {
	it.each([
		['timed, scheduling Prague, display Athens', false, 'Europe/Prague', 'Europe/Prague'],
		['timed, scheduling automatic', false, 'automatic', 'Europe/Athens'],
		['timed, scheduling empty', false, '', 'Europe/Athens'],
		['all-day keeps the display zone', true, 'Europe/Prague', 'Europe/Athens'],
		['unknown scheduling zone', false, 'Mars/Olympus', 'Europe/Athens'],
	])('%s', (_name, isAllDay, schedulingTz, expected) => {
		expect(timezoneForNewEvent({ isAllDay, displayTz: 'Europe/Athens', schedulingTz, knownTz })).toEqual(expected)
	})
})
