import { useTranslation } from "react-i18next"

interface SlotPickerProps {
	id: string
	date: string
	onDateChange: (date: string) => void
	minDate: string
	slots: { startTime: string }[] | undefined
	selectedSlot: string
	onSelectSlot: (slot: string) => void
}

/** Date field plus the slot grid; `slots === undefined` means the query is still loading. */
export function SlotPicker({
	id,
	date,
	onDateChange,
	minDate,
	slots,
	selectedSlot,
	onSelectSlot,
}: SlotPickerProps) {
	const { t } = useTranslation()

	return (
		<>
			<div>
				<label className="field-label" htmlFor={id}>
					{t("booking.pickDate")}
				</label>
				<input
					id={id}
					type="date"
					className="input"
					min={minDate}
					value={date}
					onChange={(e) => onDateChange(e.target.value)}
					required
				/>
			</div>
			{date && (
				<div>
					<p className="field-label">{t("booking.availableSlots")}</p>
					{!slots ? (
						<p className="subtle-sm">{t("booking.loadingSlots")}</p>
					) : slots.length === 0 ? (
						<p className="subtle-sm">{t("booking.noSlots")}</p>
					) : (
						<div className="grid grid-cols-4 gap-2">
							{slots.map(({ startTime }) => (
								<button
									key={startTime}
									type="button"
									onClick={() => onSelectSlot(startTime)}
									className={`cursor-pointer rounded-(--radius) border px-2 py-2.5 text-xs font-medium tabular-nums transition-colors duration-200 ${
										selectedSlot === startTime
											? "border-(--gold) bg-(--gold) text-white"
											: "border-(--border) bg-(--bg-card) text-(--text) hover:border-(--gold)/40"
									}`}
								>
									{startTime}
								</button>
							))}
						</div>
					)}
				</div>
			)}
		</>
	)
}
