/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

interface TimezoneForNewEventOptions {
	isAllDay: boolean
	/** Resolved display time zone */
	displayTz: string
	/** Scheduling time zone setting: "automatic" or an IANA identifier */
	schedulingTz: string | null | undefined
	/** Whether the time zone is known to the timezone manager */
	knownTz: (timezoneId: string) => boolean
}

/**
 * Decide in which time zone a newly created event is placed.
 *
 * All-day events keep the display time zone (the clicked day must not shift),
 * otherwise the scheduling time zone wins when it is set and known.
 *
 * @param options The options
 */
export function timezoneForNewEvent({ isAllDay, displayTz, schedulingTz, knownTz }: TimezoneForNewEventOptions): string {
	if (isAllDay || !schedulingTz || schedulingTz === 'automatic' || !knownTz(schedulingTz)) {
		return displayTz
	}
	return schedulingTz
}
