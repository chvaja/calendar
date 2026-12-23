<!--
  - SPDX-FileCopyrightText: 2019 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<li class="settings-fieldset-interior-item settings-fieldset-interior-item--timezone">
		<label :for="inputId">
			{{ fieldLabel }}
		</label>
		<TimezonePicker
			v-model="timezone"
			:uid="inputId"
			:additionalTimezones="additionalTimezones" />
		<p v-if="scheduling" class="settings-fieldset-interior-item__hint">
			{{ $t('calendar', 'New events are created and invitations sent in this time zone. If it differs from the display time zone, it is shown as a second time axis in day and week view.') }}
		</p>
		<NcTextField
			v-if="labelTimezoneId"
			v-model="timezoneLabel"
			class="settings-fieldset-interior-item__label-field"
			:label="$t('calendar', 'Label')"
			:maxlength="8" />
	</li>
</template>

<script>
import {
	showInfo,
} from '@nextcloud/dialogs'
import { NcTextField, NcTimezonePicker as TimezonePicker } from '@nextcloud/vue'
import debounce from 'debounce'
import { mapState, mapStores } from 'pinia'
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
				? this.$t('calendar', 'Scheduling time zone')
				: this.$t('calendar', 'Display time zone')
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
/* Ensure the label sits on top of the timezone picker rather than inline */
.settings-fieldset-interior-item--timezone {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
}

.settings-fieldset-interior-item__hint {
	color: var(--color-text-maxcontrast);
}

.settings-fieldset-interior-item__label-field {
	margin-top: calc(var(--default-grid-baseline) * 2);
}
</style>
