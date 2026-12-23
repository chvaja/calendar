<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<div class="timezone-settings">
		<NcFormBox>
			<NcCheckboxRadioSwitch
				v-model="mode"
				type="radio"
				name="calendar-timezone-mode"
				value="one">
				{{ t('calendar', 'One time zone') }}
			</NcCheckboxRadioSwitch>
			<NcCheckboxRadioSwitch
				v-model="mode"
				type="radio"
				name="calendar-timezone-mode"
				value="two">
				{{ t('calendar', 'Two time zones – I travel, my work stays in one time zone') }}
			</NcCheckboxRadioSwitch>
		</NcFormBox>

		<div v-if="mode === 'two'" class="timezone-settings__field">
			<label :for="workPickerId" class="timezone-settings__label">
				{{ t('calendar', 'My work time zone') }}
			</label>
			<NcTimezonePicker
				v-model="workTimezone"
				:uid="workPickerId" />
			<p class="timezone-settings__hint">
				{{ t('calendar', 'New events, meetings from proposals and booking pages use this time zone.') }}
			</p>
			<p class="timezone-settings__hint">
				{{ t('calendar', 'Attendees see this time in their invitations.') }}
			</p>
		</div>

		<div class="timezone-settings__field">
			<label :for="displayPickerId" class="timezone-settings__label">
				{{ t('calendar', 'Show the calendar in') }}
			</label>
			<NcTimezonePicker
				v-model="displayTimezone"
				:uid="displayPickerId"
				:additionalTimezones="additionalTimezones" />
			<p class="timezone-settings__hint">
				{{ mode === 'two'
					? t('calendar', 'Day and week view get a second time axis for your work time zone.')
					: t('calendar', 'Events in day and week view are placed by this time zone.') }}
			</p>
		</div>

		<p v-if="mode === 'two' && example" class="timezone-settings__example">
			{{ exampleText }}
		</p>

		<details
			v-if="mode === 'two'"
			class="timezone-settings__labels"
			:open="labelsOpen"
			@toggle="onToggleLabels">
			<summary class="timezone-settings__link">
				{{ t('calendar', 'Customize axis labels') }}
			</summary>
			<div class="timezone-settings__labels-fields">
				<div class="timezone-settings__field">
					<label :for="workLabelId" class="timezone-settings__label">
						{{ t('calendar', 'Label above the work-zone axis') }}
					</label>
					<NcTextField
						:id="workLabelId"
						v-model="workLabel"
						:label="t('calendar', 'Label above the work-zone axis')"
						labelOutside
						:placeholder="abbreviationOf(workTimezone)"
						:maxlength="LABEL_MAX_LENGTH"
						@update:modelValue="saveWorkLabel(workTimezone, $event)" />
				</div>
				<div class="timezone-settings__field">
					<label :for="localLabelId" class="timezone-settings__label">
						{{ t('calendar', 'Label above the local axis') }}
					</label>
					<NcTextField
						:id="localLabelId"
						v-model="localLabel"
						:label="t('calendar', 'Label above the local axis')"
						labelOutside
						:placeholder="abbreviationOf(resolvedDisplayTimezone)"
						:maxlength="LABEL_MAX_LENGTH"
						@update:modelValue="saveLocalLabel(resolvedDisplayTimezone, $event)" />
				</div>
				<p class="timezone-settings__hint">
					{{ t('calendar', 'Leave empty to use the standard abbreviation.') }}
				</p>
			</div>
		</details>
	</div>
</template>

<script setup lang="ts">
import type { TimezoneMode } from '@/utils/timezoneSettings.ts'

import { showInfo } from '@nextcloud/dialogs'
import { getCanonicalLocale, t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcFormBox, NcTextField, NcTimezonePicker } from '@nextcloud/vue'
import debounce from 'debounce'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { todayAbbreviation } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'
import useSettingsStore from '@/store/settings.js'
import logger from '@/utils/logger.js'
import { randomId } from '@/utils/randomId.js'
import { meetingExample, schedulingTimezoneForMode, timezoneModeOf } from '@/utils/timezoneSettings.ts'

const LABEL_MAX_LENGTH = 8
const LABEL_SAVE_DELAY = 600

const settingsStore = useSettingsStore()
const { timezone, schedulingTimezone, timezoneLabels, getResolvedTimezone: resolvedDisplayTimezone } = storeToRefs(settingsStore)

const workPickerId = `input-${randomId()}`
const displayPickerId = `input-${randomId()}`
const workLabelId = `input-${randomId()}`
const localLabelId = `input-${randomId()}`

/**
 * @param error The failure of saving a setting
 */
function reportSaveError(error: unknown) {
	logger.error(error)
	showInfo(t('calendar', 'New setting was not saved successfully.'))
}

const mode = computed<TimezoneMode>({
	get: () => timezoneModeOf(schedulingTimezone.value),
	set: (value) => {
		settingsStore.setSchedulingTimezone({ timezoneId: schedulingTimezoneForMode(value, resolvedDisplayTimezone.value) })
			.catch(reportSaveError)
	},
})

const displayTimezone = computed<string>({
	get: () => timezone.value || 'automatic',
	set: (timezoneId) => {
		settingsStore.setTimezone({ timezoneId }).catch(reportSaveError)
	},
})

const workTimezone = computed<string>({
	get: () => schedulingTimezone.value,
	set: (timezoneId) => {
		settingsStore.setSchedulingTimezone({ timezoneId }).catch(reportSaveError)
	},
})

const additionalTimezones = computed(() => [{
	continent: t('calendar', 'Automatic'),
	timezoneId: 'automatic',
	label: t(
		'calendar',
		'Automatic – follows this device ({timezone})',
		{ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
		undefined,
		{ escape: false },
	),
}])

const example = computed(() => {
	try {
		return meetingExample({
			now: new Date(),
			displayTimezone: resolvedDisplayTimezone.value,
			workTimezone: workTimezone.value,
			locale: getCanonicalLocale(),
		})
	} catch (error) {
		logger.debug('Could not compute the time zone example', { error })
		return null
	}
})

const exampleText = computed(() => example.value && t(
	'calendar',
	'Example: a meeting at {workTime} {workCity} shows here as {localTime} {localCity}.',
	example.value,
	undefined,
	{ escape: false },
))

/**
 * @param timezoneId IANA identifier
 */
function abbreviationOf(timezoneId: string): string {
	try {
		return todayAbbreviation(timezoneId)
	} catch (error) {
		logger.debug('Could not determine the abbreviation of the time zone', { error })
		return ''
	}
}

const labelsOpen = ref([workTimezone.value, resolvedDisplayTimezone.value].some((timezoneId) => !!timezoneLabels.value[timezoneId]))
const workLabel = ref('')
const localLabel = ref('')

watch([workTimezone, timezoneLabels], () => {
	workLabel.value = timezoneLabels.value[workTimezone.value] || ''
}, { immediate: true })
watch([resolvedDisplayTimezone, timezoneLabels], () => {
	localLabel.value = timezoneLabels.value[resolvedDisplayTimezone.value] || ''
}, { immediate: true })

// One debounce per field, so typing in the second one does not drop the pending save of the first
/**
 * Saves a label after the user stopped typing
 */
function createLabelSaver() {
	return debounce((timezoneId: string, label: string) => {
		settingsStore.setTimezoneLabel({ timezoneId, label }).catch(reportSaveError)
	}, LABEL_SAVE_DELAY)
}
const saveWorkLabel = createLabelSaver()
const saveLocalLabel = createLabelSaver()

/**
 * @param event Toggle event of the details element
 */
function onToggleLabels(event: Event) {
	labelsOpen.value = (event.target as HTMLDetailsElement).open
}
</script>

<style lang="scss" scoped>
.timezone-settings {
	// Same inset as the labels of form groups, so texts line up with the section heading
	--timezone-settings-text-offset: calc(var(--border-radius-element) + var(--default-grid-baseline));
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline) * 4);
}

.timezone-settings__field {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline);
}

.timezone-settings__label {
	padding-inline: var(--timezone-settings-text-offset);
	font-weight: var(--font-weight-heading, bold);
}

.timezone-settings__hint {
	padding-inline: var(--timezone-settings-text-offset);
	color: var(--color-text-maxcontrast);
}

.timezone-settings__example {
	padding-inline: var(--timezone-settings-text-offset);
}

.timezone-settings__link {
	padding-inline: var(--timezone-settings-text-offset);
	cursor: pointer;
	color: var(--color-primary-element);
	list-style: none;

	&::-webkit-details-marker {
		display: none;
	}
}

.timezone-settings__labels-fields {
	display: flex;
	flex-direction: column;
	gap: calc(var(--default-grid-baseline) * 4);
	margin-block-start: calc(var(--default-grid-baseline) * 4);
}
</style>
