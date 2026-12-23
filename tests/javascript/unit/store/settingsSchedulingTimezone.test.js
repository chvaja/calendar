/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Covers the scheduling time zone (time zone for new events): the choice of the
// zone for a new event, when the second time axis exists and the persisted settings.

import { createPinia, setActivePinia } from 'pinia'
import { setConfig } from '@/services/settings.js'
import useSettingsStore from '@/store/settings.js'

vi.mock('@/services/settings.js')
vi.mock('@/services/timezoneDataProviderService.js', () => {
	// Prague and its alias share a canonical id, as calendar-js does for aliases
	const zones = {
		'Europe/Prague': { timezoneId: 'Europe/Prague' },
		'Europe/Berlin': { timezoneId: 'Europe/Berlin' },
		'Europe/Athens': { timezoneId: 'Europe/Athens' },
		'Asia/Calcutta': { timezoneId: 'Asia/Kolkata' },
		'Asia/Kolkata': { timezoneId: 'Asia/Kolkata' },
		UTC: { timezoneId: 'UTC' },
	}
	const manager = { getTimezoneForId: (id) => zones[id] ?? null }
	return { default: () => manager }
})

describe('store/settings scheduling time zone', () => {
	let store

	beforeEach(() => {
		setConfig.mockClear()
		setActivePinia(createPinia())
		store = useSettingsStore()
	})

	it('creates a timed event in the scheduling zone, an all-day event in the display zone', () => {
		store.timezone = 'Europe/Athens'
		store.schedulingTimezone = 'Europe/Prague'

		expect(store.getTimezoneForNewEvents(false)).toEqual('Europe/Prague')
		expect(store.getTimezoneForNewEvents(true)).toEqual('Europe/Athens')
	})

	it('behaves as before with the default (automatic) - even with a manually chosen display zone', () => {
		store.timezone = 'Asia/Tokyo'

		expect(store.getTimezoneForNewEvents(false)).toEqual(store.getResolvedTimezone)
		expect(store.getTimezoneForNewEvents(false)).toEqual('Asia/Tokyo')
	})

	it('falls back to the display zone when the scheduling zone is unknown', () => {
		store.timezone = 'Europe/Athens'
		store.schedulingTimezone = 'Mars/Olympus'

		expect(store.getTimezoneForNewEvents(false)).toEqual('Europe/Athens')
	})

	it.each([
		['automatic', null],
		['Europe/Athens', null],
		['Asia/Calcutta', null],
		['Mars/Olympus', null],
		['Europe/Prague', 'Europe/Prague'],
	])('second axis for scheduling zone %s: %s', (scheduling, expected) => {
		store.timezone = scheduling === 'Asia/Calcutta' ? 'Asia/Kolkata' : 'Europe/Athens'
		store.schedulingTimezone = scheduling

		expect(store.getResolvedSchedulingTimezone).toEqual(expected)
	})

	it('has no second axis when the scheduling zone equals the automatically resolved display zone', () => {
		store.timezone = 'automatic'
		store.schedulingTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone

		expect(store.getResolvedSchedulingTimezone).toEqual(null)
	})

	it('persists a changed scheduling zone and skips unchanged values', async () => {
		await store.setSchedulingTimezone({ timezoneId: 'automatic' })
		expect(setConfig).not.toHaveBeenCalled()

		await store.setSchedulingTimezone({ timezoneId: 'Europe/Prague' })
		expect(setConfig).toHaveBeenCalledWith('schedulingTimezone', 'Europe/Prague')
		expect(store.schedulingTimezone).toEqual('Europe/Prague')
	})

	it('persists labels as JSON and removes a label when it is emptied', async () => {
		await store.setTimezoneLabel({ timezoneId: 'Europe/Prague', label: 'CZ' })
		expect(setConfig).toHaveBeenLastCalledWith('timezoneLabels', '{"Europe/Prague":"CZ"}')
		expect(store.timezoneLabels).toEqual({ 'Europe/Prague': 'CZ' })

		await store.setTimezoneLabel({ timezoneId: 'Europe/Prague', label: '' })
		expect(setConfig).toHaveBeenLastCalledWith('timezoneLabels', '{}')
		expect(store.timezoneLabels).toEqual({})
	})

	it('keeps both labels when two saves overlap', async () => {
		let releaseFirst
		setConfig.mockImplementationOnce(() => new Promise((resolve) => {
			releaseFirst = resolve
		}))

		const first = store.setTimezoneLabel({ timezoneId: 'America/New_York', label: 'NYC' })
		const second = store.setTimezoneLabel({ timezoneId: 'Asia/Tokyo', label: 'TYO' })
		await vi.waitFor(() => expect(releaseFirst).toBeDefined())
		releaseFirst()
		await Promise.all([first, second])

		expect(setConfig).toHaveBeenLastCalledWith('timezoneLabels', '{"America/New_York":"NYC","Asia/Tokyo":"TYO"}')
		expect(store.timezoneLabels).toEqual({ 'America/New_York': 'NYC', 'Asia/Tokyo': 'TYO' })
	})

	it('goes on saving after a failed save', async () => {
		setConfig.mockRejectedValueOnce(new Error('offline'))

		await expect(store.setTimezoneLabel({ timezoneId: 'Asia/Tokyo', label: 'TYO' })).rejects.toThrow('offline')
		await store.setTimezoneLabel({ timezoneId: 'Asia/Tokyo', label: 'TYO' })

		expect(store.timezoneLabels).toEqual({ 'Asia/Tokyo': 'TYO' })
	})

	it('reads the empty labels the server sends as an empty array', () => {
		store.loadSettingsFromServer({ timezoneLabels: [] })

		expect(store.timezoneLabels).toEqual({})
	})
})
