<!--
  - SPDX-FileCopyrightText: 2019 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<div class="timezone-field">
		<label :for="inputId">
			{{ fieldLabel }}
		</label>
		<TimezonePicker
			v-model="timezone"
			:uid="inputId"
			:additionalTimezones="additionalTimezones" />
		<p class="timezone-field__hint">
			{{ fieldHint }}
		</p>
		<NcTextField
			v-if="labelTimezoneId"
			v-model="timezoneLabel"
			class="timezone-field__abbreviation"
			:label="$t('calendar', 'Abbreviation above the time axis')"
			:placeholder="automaticAbbreviation"
			:helperText="$t('calendar', 'Shown above this time axis in day and week view. Leave empty for the standard abbreviation ({abbreviation}). Saved for this time zone only.', { abbreviation: automaticAbbreviation })"
			:maxlength="8" />
	</div>
</template>

<script>
import {
	showInfo,
} from '@nextcloud/dialogs'
import { NcTextField, NcTimezonePicker as TimezonePicker } from '@nextcloud/vue'
import debounce from 'debounce'
import { mapState, mapStores } from 'pinia'
import { todayAbbreviation } from '@/fullcalendar/rendering/schedulingTimezoneAxis.ts'
import useSettingsStore from '@/store/settings.js'
import logger from '@/utils/logger.js'
import { randomId } from '@/utils/randomId.js'

export default {
	name: 'SettingsTimezoneSelect',
	components: {
		NcTextField,
		TimezonePicker,
	},

	props: {
		/**
		 * Whether this selects the scheduling time zone (for new events)
		 * instead of the display time zone
		 */
		scheduling: {
			type: Boolean,
			default: false,
		},
	},

	data() {
		return {
			timezone: null,
			timezoneLabel: '',
		}
	},

	computed: {
		...mapStores(useSettingsStore),
		...mapState(useSettingsStore, {
			initialTimezone(store) {
				return (this.scheduling ? store.schedulingTimezone : store.timezone) || 'automatic'
			},
			timezoneLabels: 'timezoneLabels',
			resolvedTimezone: 'getResolvedTimezone',
		}),

		fieldLabel() {
			return this.scheduling
				? this.$t('calendar', 'Create new events in')
				: this.$t('calendar', 'Show the calendar in')
		},

		fieldHint() {
			return this.scheduling
				? this.$t('calendar', 'New events, meetings created from proposals and new booking pages use this time zone, so invitations show this time to attendees. If it differs from the zone above, day and week view show a second time axis for it.')
				: this.$t('calendar', 'Events are placed in the day and week view by this time zone. "Automatic" follows the time zone of your device, so it changes on its own when you travel.')
		},

		/**
		 * Abbreviation the axis shows for this zone today when no custom one is set
		 *
		 * @return {string}
		 */
		automaticAbbreviation() {
			try {
				return todayAbbreviation(this.labelTimezoneId)
			} catch (error) {
				logger.debug('Could not determine the abbreviation of the time zone', { error })
				return ''
			}
		},

		/**
		 * Time zone the custom label belongs to, none while the scheduling zone is automatic
		 *
		 * @return {string|null}
		 */
		labelTimezoneId() {
			if (!this.scheduling) {
				return this.resolvedTimezone
			}
			return this.timezone && this.timezone !== 'automatic' ? this.timezone : null
		},

		inputId() {
			return `input-${randomId()}`
		},

		/**
		 * Offer "Automatic" as an additional timezone
		 *
		 * @return {object[]}
		 */
		additionalTimezones() {
			const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
			return [{
				continent: this.$t('calendar', 'Automatic'),
				timezoneId: 'automatic',
				label: this.scheduling
					? this.$t('calendar', 'Automatic (same as display)')
					: this.$t('calendar', 'Automatic ({timezone})', { timezone }),
			}]
		},
	},

	watch: {
		timezone(newTimezoneId) {
			this.setTimezoneValue(newTimezoneId)
		},

		labelTimezoneId: {
			immediate: true,
			handler(timezoneId) {
				this.timezoneLabel = (timezoneId && this.timezoneLabels[timezoneId]) || ''
			},
		},

		timezoneLabel(label) {
			// Loading the label of another zone is not an edit
			if (this.labelTimezoneId && label !== (this.timezoneLabels[this.labelTimezoneId] || '')) {
				this.saveLabel(this.labelTimezoneId, label)
			}
		},
	},

	created() {
		this.saveLabel = debounce((timezoneId, label) => {
			this.settingsStore.setTimezoneLabel({ timezoneId, label })
				.catch((error) => {
					logger.error(error)
					showInfo(this.$t('calendar', 'New setting was not saved successfully.'))
				})
		}, 600)
	},

	mounted() {
		this.timezone = this.initialTimezone
	},

	methods: {
		/**
		 * Updates the timezone set by the user
		 *
		 * @param {string} timezoneId New timezoneId to save
		 */
		setTimezoneValue(timezoneId) {
			const save = this.scheduling
				? this.settingsStore.setSchedulingTimezone({ timezoneId })
				: this.settingsStore.setTimezone({ timezoneId })
			save
				.catch((error) => {
					logger.error(error)
					showInfo(this.$t('calendar', 'New setting was not saved successfully.'))
				})
		},
	},
}
</script>

<style scoped>
.timezone-field {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	margin-block-end: calc(var(--default-grid-baseline) * 4);
}

.timezone-field__hint {
	color: var(--color-text-maxcontrast);
}

.timezone-field__abbreviation {
	margin-block-start: calc(var(--default-grid-baseline) * 2);
	padding-inline-start: calc(var(--default-grid-baseline) * 4);
	border-inline-start: var(--border-width-input-focused, 2px) solid var(--color-border);
}
</style>
