/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { describe, expect, it } from 'vitest'
import { meetingExample } from '@/utils/timezoneSettings.ts'

describe('utils/timezoneSettings', () => {
	describe('meetingExample', () => {
		const now = new Date('2027-01-15T12:00:00Z')

		it('converts 9:00 of the work zone to the shown zone', () => {
			expect(meetingExample({ now, displayTimezone: 'Europe/Athens', workTimezone: 'Europe/Prague', locale: 'en-GB' }))
				.toEqual({ workTime: '9:00', localTime: '10:00' })
		})

		it('follows daylight saving time of today', () => {
			// US summer time started on 14 March, the EU one starts on 28 March
			const between = new Date('2027-03-20T12:00:00Z')
			expect(meetingExample({ now: between, displayTimezone: 'Europe/Prague', workTimezone: 'America/New_York', locale: 'en-GB' }))
				.toMatchObject({ localTime: '14:00' })
			expect(meetingExample({ now, displayTimezone: 'Europe/Prague', workTimezone: 'America/New_York', locale: 'en-GB' }))
				.toMatchObject({ localTime: '15:00' })
		})

		it('formats both times the same way for the locale', () => {
			expect(meetingExample({ now, displayTimezone: 'Europe/Athens', workTimezone: 'Europe/Prague', locale: 'en-US' }))
				.toMatchObject({ workTime: '9:00 AM', localTime: '10:00 AM' })
		})

		it('handles half hour zones', () => {
			expect(meetingExample({ now, displayTimezone: 'Asia/Kolkata', workTimezone: 'Europe/Prague', locale: 'en-GB' }))
				.toMatchObject({ localTime: '13:30' })
		})

		it('has no example when both zones show the same time', () => {
			expect(meetingExample({ now, displayTimezone: 'Europe/Prague', workTimezone: 'Europe/Berlin', locale: 'en-GB' })).toBeNull()
			expect(meetingExample({ now, displayTimezone: 'Europe/Prague', workTimezone: 'Europe/Prague', locale: 'en-GB' })).toBeNull()
		})
	})
})
