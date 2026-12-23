/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Why: axis labels typed in the settings were lost. A finished save wrote the stored value
// back into the other field (wiping what was typed there), and a save pending after the
// last keystroke was lost when the user left too early.

import { mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { LABEL_SAVE_DELAY, useTimezoneLabelField } from '@/composables/useTimezoneLabelField.ts'

afterEach(() => {
	vi.useRealTimers()
})

/**
 * @param stored Labels in the store
 */
function mountField(stored: Record<string, string> = {}) {
	const timezoneId = ref('America/New_York')
	const save = vi.fn()
	let field!: ReturnType<typeof useTimezoneLabelField>
	const wrapper = mount(defineComponent({
		setup() {
			field = useTimezoneLabelField(timezoneId, (id) => stored[id] ?? '', save)
			return () => null
		},
	}))
	return { field, save, wrapper, timezoneId, stored }
}

/**
 * @param field The field
 * @param field.onInput Handler of the text input
 * @param text What is typed, character by character
 * @param delay Pause before each character
 */
function type(field: { onInput: (label: string) => void }, text: string, delay: number) {
	for (let length = 1; length <= text.length; length++) {
		vi.advanceTimersByTime(delay)
		field.onInput(text.slice(0, length))
	}
}

describe('useTimezoneLabelField', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	it('saves the whole text once the user stopped typing, not every character', () => {
		const { field, save } = mountField()

		type(field, 'NYC', 150)
		expect(save).not.toHaveBeenCalled()
		vi.advanceTimersByTime(LABEL_SAVE_DELAY)

		expect(save).toHaveBeenCalledTimes(1)
		expect(save).toHaveBeenCalledWith('America/New_York', 'NYC')
	})

	it('saves at once when the field loses focus', () => {
		const { field, save } = mountField()

		type(field, 'NYC', 150)
		field.flush()

		expect(save).toHaveBeenCalledWith('America/New_York', 'NYC')
		vi.advanceTimersByTime(LABEL_SAVE_DELAY * 2)
		expect(save).toHaveBeenCalledTimes(1)
	})

	it('saves a pending label when the component goes away', () => {
		const { field, save, wrapper } = mountField()

		type(field, 'NYC', 150)
		wrapper.unmount()

		expect(save).toHaveBeenCalledWith('America/New_York', 'NYC')
	})

	it('saves a pending label when the page is left', () => {
		const { field, save } = mountField()

		type(field, 'NYC', 150)
		window.dispatchEvent(new Event('pagehide'))

		expect(save).toHaveBeenCalledWith('America/New_York', 'NYC')
	})

	it('never replaces the typed text, whatever the store gets meanwhile', () => {
		const { field, stored } = mountField()

		type(field, 'TY', 150)
		stored['America/New_York'] = 'NYC'
		vi.advanceTimersByTime(LABEL_SAVE_DELAY)
		type(field, 'TYO', 0)

		expect(field.text.value).toEqual('TYO')
	})

	it('starts with the saved label and switches it with the time zone', async () => {
		const { field, timezoneId } = mountField({ 'America/New_York': 'NYC', 'Asia/Tokyo': 'TYO' })
		expect(field.text.value).toEqual('NYC')

		timezoneId.value = 'Asia/Tokyo'
		await Promise.resolve()

		expect(field.text.value).toEqual('TYO')
	})

	it('saves a pending label under the time zone it was typed for', async () => {
		const { field, save, timezoneId } = mountField()

		type(field, 'NYC', 150)
		timezoneId.value = 'Asia/Tokyo'
		await Promise.resolve()

		expect(save).toHaveBeenCalledWith('America/New_York', 'NYC')
	})
})
