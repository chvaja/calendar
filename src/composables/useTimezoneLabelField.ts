/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Ref } from 'vue'

import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

/** Quiet time after the last keystroke before the label is saved */
export const LABEL_SAVE_DELAY = 600

/**
 * Text field of the custom label of one time zone.
 *
 * The text is what the user typed: saving never writes back into it. It is loaded from the
 * store only when the field starts and when it switches to another time zone. A save runs
 * after the user stopped typing, and at once when the field loses focus, the time zone
 * changes, the component goes away or the page is left.
 *
 * @param timezoneId Time zone the label belongs to
 * @param storedLabel Gets the saved label of a time zone
 * @param save Saves the label of a time zone, empty removes it
 */
export function useTimezoneLabelField(
	timezoneId: Ref<string>,
	storedLabel: (timezoneId: string) => string,
	save: (timezoneId: string, label: string) => void,
) {
	const text = ref(storedLabel(timezoneId.value))
	let pending: { timezoneId: string, label: string } | null = null
	let timer: ReturnType<typeof setTimeout> | undefined

	/**
	 * Saves the label typed so far, if it was not saved yet
	 */
	function flush() {
		clearTimeout(timer)
		if (!pending) {
			return
		}
		const { timezoneId, label } = pending
		pending = null
		save(timezoneId, label)
	}

	/**
	 * @param label The text of the field after the keystroke
	 */
	function onInput(label: string) {
		text.value = label
		pending = { timezoneId: timezoneId.value, label }
		clearTimeout(timer)
		timer = setTimeout(flush, LABEL_SAVE_DELAY)
	}

	watch(timezoneId, (newTimezoneId) => {
		flush()
		text.value = storedLabel(newTimezoneId)
	})
	onMounted(() => window.addEventListener('pagehide', flush))
	onBeforeUnmount(() => {
		window.removeEventListener('pagehide', flush)
		flush()
	})

	return { text, onInput, flush }
}
