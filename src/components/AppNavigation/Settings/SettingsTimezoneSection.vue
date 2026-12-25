<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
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
			{{ t('calendar', 'Two time zones: I travel, my work stays in one time zone') }}
		</NcCheckboxRadioSwitch>
	</NcFormBox>

	<NcFormGroup
		v-if="mode === 'two'"
		:label="t('calendar', 'My work time zone')"
		:description="t('calendar', 'New events, meetings from proposals and booking pages use this time zone. Attendees see this time in their invitations.')">
		<NcTimezonePicker v-model="workTimezone" />
	</NcFormGroup>

	<NcFormGroup
		:label="t('calendar', 'Show the calendar in')"
		:description="mode === 'two'
			? t('calendar', 'Day and week view get a second time axis for your work time zone.')
			: t('calendar', 'Events in day and week view are placed by this time zone.')">
		<NcTimezonePicker v-model="displayTimezone" :additionalTimezones="additionalTimezones" />
		<NcNoteCard v-if="exampleText" type="info">
			{{ exampleText }}
		</NcNoteCard>
	</NcFormGroup>

	<template v-if="mode === 'two'">
		<NcFormBox>
			<NcCheckboxRadioSwitch v-model="customizeLabels" type="switch">
				{{ t('calendar', 'Customize axis labels') }}
			</NcCheckboxRadioSwitch>
		</NcFormBox>
		<NcFormGroup
			v-if="customizeLabels"
			:label="t('calendar', 'Customize axis labels')"
			:description="t('calendar', 'Leave empty to use the standard abbreviation.')"
			hideLabel>
			<NcTextField
				v-model="workLabel"
				:label="t('calendar', 'Label above the work-zone axis')"
				:placeholder="todayAbbreviation(workTimezone)"
				:maxlength="LABEL_MAX_LENGTH"
				@change="saveLabel(workTimezone, workLabel)" />
			<NcTextField
				v-model="localLabel"
				:label="t('calendar', 'Label above the local axis')"
				:placeholder="todayAbbreviation(resolvedDisplayTimezone)"
				:maxlength="LABEL_MAX_LENGTH"
				@change="saveLabel(resolvedDisplayTimezone, localLabel)" />
		</NcFormGroup>
	</template>
</template>

<script setup lang="ts">
import { showInfo } from '@nextcloud/dialogs'
import { getCanonicalLocale, t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcFormBox, NcFormGroup, NcNoteCard, NcTextField, NcTimezonePicker } from '@nextcloud/vue'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { todayAbbreviation } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'
import useSettingsStore from '@/store/settings.js'
import logger from '@/utils/logger.js'
import { meetingExample } from '@/utils/timezoneSettings.ts'

const LABEL_MAX_LENGTH = 8

const settingsStore = useSettingsStore()
const { timezone, schedulingTimezone, timezoneLabels, getResolvedTimezone: resolvedDisplayTimezone } = storeToRefs(settingsStore)

/**
 * @param error The failure
 */
function reportSaveError(error: unknown) {
	logger.error(error)
	showInfo(t('calendar', 'New setting was not saved successfully.'))
}

const mode = computed<'one' | 'two'>({
	get: () => (!schedulingTimezone.value || schedulingTimezone.value === 'automatic' ? 'one' : 'two'),
	set: (value) => {
		const timezoneId = value === 'one' ? 'automatic' : resolvedDisplayTimezone.value
		settingsStore.setSchedulingTimezone({ timezoneId }).catch(reportSaveError)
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
		'Automatic: follows this device ({timezone})',
		{ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
		undefined,
		{ escape: false },
	),
}])

const exampleText = computed(() => {
	const example = mode.value === 'two' && meetingExample({
		now: new Date(),
		displayTimezone: resolvedDisplayTimezone.value,
		workTimezone: workTimezone.value,
		locale: getCanonicalLocale(),
	})
	if (!example) {
		return ''
	}
	const cityOf = (timezoneId: string) => (timezoneId.split('/').pop() ?? timezoneId).replaceAll('_', ' ')
	return t(
		'calendar',
		'Example: a meeting at {workTime} {workCity} shows here as {localTime} {localCity}.',
		{ ...example, workCity: cityOf(workTimezone.value), localCity: cityOf(resolvedDisplayTimezone.value) },
		undefined,
		{ escape: false },
	)
})

const labelOf = (timezoneId: string) => timezoneLabels.value[timezoneId] ?? ''
const workLabel = ref(labelOf(workTimezone.value))
const localLabel = ref(labelOf(resolvedDisplayTimezone.value))
const customizeLabels = ref(!!workLabel.value || !!localLabel.value)
watch(workTimezone, (timezoneId) => {
	workLabel.value = labelOf(timezoneId)
})
watch(resolvedDisplayTimezone, (timezoneId) => {
	localLabel.value = labelOf(timezoneId)
})

/**
 * @param timezoneId IANA identifier
 * @param label Empty removes the label
 */
function saveLabel(timezoneId: string, label: string) {
	settingsStore.setTimezoneLabel({ timezoneId, label }).catch(reportSaveError)
}

onBeforeUnmount(() => {
	for (const [timezoneId, label] of [[workTimezone.value, workLabel.value], [resolvedDisplayTimezone.value, localLabel.value]]) {
		if (label !== labelOf(timezoneId)) {
			saveLabel(timezoneId, label)
		}
	}
})
</script>
