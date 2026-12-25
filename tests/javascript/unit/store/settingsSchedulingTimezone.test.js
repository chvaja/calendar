/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { createPinia, setActivePinia } from 'pinia'
import { setConfig } from '@/services/settings.js'
import useSettingsStore from '@/store/settings.js'

vi.mock('@/services/settings.js')
vi.mock('@/services/timezoneDataProviderService.js', () => {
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

	it.each([
		['timed event in the scheduling zone', false, 'Europe/Prague', 'Europe/Prague'],
		['all-day event in the display zone', true, 'Europe/Prague', 'Europe/Athens'],
		['automatic scheduling zone', false, 'automatic', 'Europe/Athens'],
		['empty scheduling zone', false, '', 'Europe/Athens'],
		['unknown scheduling zone', false, 'Mars/Olympus', 'Europe/Athens'],
	])('zone of a new event: %s', (_name, isAllDay, scheduling, expected) => {
		store.timezone = 'Europe/Athens'
		store.schedulingTimezone = scheduling

		expect(store.getTimezoneForNewEvents(isAllDay)).toEqual(expected)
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

	it('restores the previous label when saving fails', async () => {
		await store.setTimezoneLabel({ timezoneId: 'Europe/Prague', label: 'CZ' })
		setConfig.mockRejectedValueOnce(new Error('offline'))

		await expect(store.setTimezoneLabel({ timezoneId: 'Europe/Prague', label: 'PRG' })).rejects.toThrow('offline')

		expect(store.timezoneLabels).toEqual({ 'Europe/Prague': 'CZ' })
	})

	it('reads the empty labels the server sends as an empty array', () => {
		store.loadSettingsFromServer({ timezoneLabels: [] })

		expect(store.timezoneLabels).toEqual({})
	})
})
