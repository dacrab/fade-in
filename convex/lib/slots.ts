interface ExistingAppt {
	startTime: string
	endTime: string
}

export const SLOT_CONFIG = {
	START_HOUR: 9,
	END_HOUR: 19,
	INTERVAL_MINUTES: 30,
} as const

export interface DayWindow {
	startMinute: number
	endMinute: number
}

/** Shared default window for generation and server-side bounds checks. */
export const DEFAULT_WINDOW: DayWindow = {
	startMinute: SLOT_CONFIG.START_HOUR * 60,
	endMinute: SLOT_CONFIG.END_HOUR * 60,
}

export function timeToMinutes(time: string): number {
	const [h, m] = time.split(":").map(Number)
	return (h ?? 0) * 60 + (m ?? 0)
}

export const WEEK_DAYS = [
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
	"sunday",
] as const

export type WeekDay = (typeof WEEK_DAYS)[number]

export function weekdayOf(dateStr: string): WeekDay {
	const [y, m, d] = dateStr.split("-").map(Number)
	const day = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getDay()
	return WEEK_DAYS[(day + 6) % 7] ?? "monday"
}

function toTime(minutes: number): string {
	return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
}

/** Default opening hours for a fresh shop, derived from the slot window. */
export const DEFAULT_DAY_HOURS = {
	open: toTime(DEFAULT_WINDOW.startMinute),
	close: toTime(DEFAULT_WINDOW.endMinute),
	closed: false,
} as const

export function addMinutes(time: string, minutes: number): string {
	return toTime(timeToMinutes(time) + minutes)
}

export function overlaps(startTime: string, endTime: string, other: ExistingAppt): boolean {
	return startTime < other.endTime && endTime > other.startTime
}

export function generateSlots(
	durationMinutes: number,
	existing: ExistingAppt[],
	window: DayWindow = DEFAULT_WINDOW,
): string[] {
	const slots: string[] = []

	for (
		let start = window.startMinute;
		start < window.endMinute;
		start += SLOT_CONFIG.INTERVAL_MINUTES
	) {
		const end = start + durationMinutes
		if (end > window.endMinute) break
		const hasConflict = existing.some((a) => overlaps(toTime(start), toTime(end), a))
		if (!hasConflict) slots.push(toTime(start))
	}

	return slots
}
