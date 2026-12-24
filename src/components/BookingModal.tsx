import { useAction, useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { Check, ChevronLeft, ChevronRight, Users } from "lucide-react"
import { type ReactNode, useState } from "react"
import { useTranslation } from "react-i18next"
import { useAuth } from "#/hooks/useAuth"
import { useFormatters } from "#/hooks/useFormatters"
import { nextDayIso } from "#/lib/format"
import type { Barbershop } from "#/types"
import { api } from "#convex/_generated/api"
import type { Id } from "#convex/_generated/dataModel"
import { addMinutes } from "#convex/lib/slots"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/Dialog"
import { SlotPicker } from "./ui/SlotPicker"
import { showToast } from "./ui/Toast"

type Step = 1 | 2 | 3 | 4
type BarberChoice = Id<"barbers"> | "any"
type Services = FunctionReturnType<typeof api.services.listByShop>
type Barbers = FunctionReturnType<typeof api.barbers.listByShop>

const STEPS = ["services", "barber", "date", "confirm"] as const
const PAYMENT_METHODS = [
	["onsite", "booking.payAtShop"],
	["online", "booking.payOnline"],
] as const

function parsePolarCheckoutUrl(raw: string): string {
	const parsed = new URL(raw)
	const trustedHost = parsed.hostname === "polar.sh" || parsed.hostname.endsWith(".polar.sh")
	if (parsed.protocol !== "https:" || !trustedHost) throw new Error("Invalid checkout URL")
	return parsed.href
}

const optionClass = (selected: boolean) =>
	selected
		? "border-(--gold)/40 bg-(--gold)/5"
		: "border-(--border) bg-(--bg-card) hover:border-(--border-hover)"

function CheckBox({ checked }: { checked: boolean }) {
	return (
		<div
			className={`flex h-5 w-5 items-center justify-center rounded-[3px] border transition-colors duration-200 ${checked ? "border-(--gold) bg-(--gold)" : "border-(--border-hover) bg-(--bg-card)"}`}
		>
			{checked && <Check size={12} className="text-(--bg-card)" />}
		</div>
	)
}

function OptionButton({
	selected,
	onClick,
	children,
}: {
	selected: boolean
	onClick: () => void
	children: ReactNode
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={`flex w-full cursor-pointer items-center gap-3 rounded-(--radius) border p-4 text-left transition-colors duration-200 ${optionClass(selected)}`}
		>
			{children}
		</button>
	)
}

function StepServices({
	services,
	selected,
	onToggle,
}: {
	services: Services | undefined
	selected: Id<"services">[]
	onToggle: (id: Id<"services">) => void
}) {
	const { t } = useTranslation()
	const f = useFormatters()

	if (!services) return <p className="subtle-sm">{t("common.loading")}</p>
	if (services.length === 0) return <p className="subtle-sm">{t("booking.noServices")}</p>

	return (
		<div className="space-y-3">
			<p className="muted-sm mb-4">{t("booking.selectServices")}</p>
			{services.map((svc) => (
				<OptionButton
					key={svc._id}
					selected={selected.includes(svc._id)}
					onClick={() => onToggle(svc._id)}
				>
					<CheckBox checked={selected.includes(svc._id)} />
					<div className="flex-1 min-w-0">
						<div className="strong-sm">{svc.name}</div>
						<div className="field-hint">{t("booking.duration", { minutes: svc.durationMinutes })}</div>
					</div>
					<div className="font-semibold text-sm text-(--gold)">{f.formatPrice(svc.price)}</div>
				</OptionButton>
			))}
		</div>
	)
}

function StepBarber({
	barbers,
	choice,
	onChoose,
}: {
	barbers: Barbers | undefined
	choice: BarberChoice | null
	onChoose: (choice: BarberChoice) => void
}) {
	const { t } = useTranslation()

	if (!barbers) return <p className="subtle-sm">{t("common.loading")}</p>
	if (barbers.length === 0) return <p className="subtle-sm">{t("booking.noBarbers")}</p>

	return (
		<div className="space-y-3">
			<p className="muted-sm mb-4">{t("booking.chooseBarber")}</p>
			<OptionButton selected={choice === "any"} onClick={() => onChoose("any")}>
				<div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 bg-(--gold)/10 text-(--gold)">
					<Users size={18} />
				</div>
				<div className="flex-1">
					<div className="strong-sm">{t("booking.anyBarber")}</div>
				</div>
				<CheckBox checked={choice === "any"} />
			</OptionButton>
			{barbers.map((b) => (
				<OptionButton key={b._id} selected={choice === b._id} onClick={() => onChoose(b._id)}>
					<div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 bg-(--gold)/10 text-(--gold)">
						<span className="text-sm font-semibold">{b.name.charAt(0)}</span>
					</div>
					<div className="flex-1">
						<div className="strong-sm">{b.name}</div>
						{b.specializations.length > 0 && (
							<div className="field-hint">{b.specializations.join(", ")}</div>
						)}
					</div>
					<CheckBox checked={choice === b._id} />
				</OptionButton>
			))}
		</div>
	)
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: large linear JSX view component
export default function BookingModal({ shop, onClose }: { shop: Barbershop; onClose: () => void }) {
	const { t } = useTranslation()
	const f = useFormatters()
	const { user } = useAuth()
	const [step, setStep] = useState<Step>(1)
	const [selectedServices, setSelectedServices] = useState<Id<"services">[]>([])
	const [barberChoice, setBarberChoice] = useState<BarberChoice | null>(null)
	const [selectedDate, setSelectedDate] = useState("")
	const [selectedSlot, setSelectedSlot] = useState("")
	const [notes, setNotes] = useState("")
	const [loading, setLoading] = useState(false)
	const [paymentMethod, setPaymentMethod] = useState<"onsite" | "online">("onsite")

	const services = useQuery(api.services.listByShop, { barbershopId: shop._id })
	const barbers = useQuery(api.barbers.listByShop, { barbershopId: shop._id })

	const selectedServiceDocs = services?.filter((s) => selectedServices.includes(s._id)) ?? []
	const totalDuration = selectedServiceDocs.reduce((acc, s) => acc + s.durationMinutes, 0) || 30
	const totalPrice = selectedServiceDocs.reduce((acc, s) => acc + s.price, 0)

	const slots = useQuery(
		api.appointments.getAvailableSlots,
		barberChoice && selectedDate
			? {
					barbershopId: shop._id,
					date: selectedDate,
					durationMinutes: totalDuration,
					...(barberChoice === "any" ? {} : { barberId: barberChoice }),
				}
			: "skip",
	)

	const chosenBarberId =
		barberChoice === "any"
			? (slots?.find((s) => s.startTime === selectedSlot)?.barberId ?? null)
			: barberChoice

	const createCheckout = useAction(api.payments.createCheckoutSession)
	const createAppointment = useMutation(api.appointments.create)
	const minDate = nextDayIso()

	const toggleService = (id: Id<"services">) =>
		setSelectedServices((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]))

	const pickBarber = (choice: BarberChoice) => {
		setBarberChoice(choice)
		setSelectedSlot("")
	}

	const pickDate = (date: string) => {
		setSelectedDate(date)
		setSelectedSlot("")
	}

	const handleConfirm = async () => {
		if (!user) {
			showToast(t("booking.signInRequired"), "error")
			return
		}
		if (!(chosenBarberId && selectedDate && selectedSlot)) return
		setLoading(true)
		try {
			const booking = {
				barbershopId: shop._id,
				barberId: chosenBarberId,
				serviceIds: selectedServices,
				date: selectedDate,
				startTime: selectedSlot,
				endTime: addMinutes(selectedSlot, totalDuration),
				...(notes ? { notes } : {}),
			}
			if (paymentMethod === "online") {
				const { url } = await createCheckout(booking)
				window.location.assign(parsePolarCheckoutUrl(url))
				return
			}
			await createAppointment(booking)
			showToast(t("booking.booked"), "success")
			onClose()
		} catch {
			showToast(t("booking.failed"), "error")
		} finally {
			setLoading(false)
		}
	}

	const stepLabels = STEPS.map((k) => t(`booking.steps.${k}`))
	const canNext =
		(step === 1 && selectedServices.length > 0) ||
		(step === 2 && barberChoice !== null) ||
		(step === 3 && selectedDate !== "" && selectedSlot !== "" && chosenBarberId !== null) ||
		step === 4

	const chosenBarber = barbers?.find((b) => b._id === chosenBarberId)
	const summaryRows: [string, string][] = [
		[t("booking.summaryFields.shop"), shop.name],
		[t("booking.summaryFields.services"), selectedServiceDocs.map((s) => s.name).join(", ")],
		[t("booking.summaryFields.barber"), chosenBarber?.name ?? t("booking.anyBarber")],
		[t("booking.summaryFields.date"), f.formatDate(selectedDate)],
		[t("booking.summaryFields.time"), selectedSlot],
		[t("booking.summaryFields.duration"), t("booking.duration", { minutes: totalDuration })],
	]

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose()
			}}
		>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader onClose={onClose}>
					<DialogTitle>{t("booking.title", { name: shop.name })}</DialogTitle>
					<DialogDescription>
						{t("booking.step", { current: step, total: 4 })} — {stepLabels[step - 1]}
					</DialogDescription>
				</DialogHeader>

				<div className="grid grid-cols-4 gap-2 px-6 pb-4">
					{stepLabels.map((label, i) => (
						<div key={label}>
							<div
								className={`h-0.5 w-full transition-colors duration-300 ${i + 1 <= step ? "bg-(--gold)" : "bg-(--border)"}`}
							/>
							<span
								className={`mt-2 block text-[9.5px] font-semibold uppercase tracking-[0.08em] transition-colors ${i + 1 <= step ? "text-(--text)" : "text-(--text-subtle)"}`}
							>
								{label}
							</span>
						</div>
					))}
				</div>

				<div className="px-6 pb-2 max-h-[55vh] overflow-y-auto">
					{step === 1 && (
						<StepServices services={services} selected={selectedServices} onToggle={toggleService} />
					)}
					{step === 2 && <StepBarber barbers={barbers} choice={barberChoice} onChoose={pickBarber} />}
					{step === 3 && (
						<div className="space-y-5">
							<SlotPicker
								id="booking-date"
								date={selectedDate}
								onDateChange={pickDate}
								minDate={minDate}
								slots={slots}
								selectedSlot={selectedSlot}
								onSelectSlot={setSelectedSlot}
							/>
							<div>
								<label className="block strong-sm mb-2" htmlFor="booking-notes">
									{t("booking.notes")}
								</label>
								<textarea
									id="booking-notes"
									className="input resize-none"
									rows={3}
									placeholder={t("booking.notesPlaceholder")}
									value={notes}
									onChange={(e) => setNotes(e.target.value)}
								/>
							</div>
						</div>
					)}
					{step === 4 && (
						<div className="space-y-5">
							<h3 className="font-serif text-xl font-medium tracking-[-0.02em] text-(--text)">
								{t("booking.summary")}
							</h3>
							<div className="rounded-(--radius-lg) p-5 space-y-3 bg-(--bg-card) border border-(--border)">
								{summaryRows.map(([label, val]) => (
									<div key={label} className="flex justify-between text-sm">
										<span className="text-(--text-muted)">{label}</span>
										<span className="font-medium text-(--text) text-right max-w-[60%]">{val}</span>
									</div>
								))}
								<div className="my-3 h-px bg-(--bg-input)" />
								<div className="flex justify-between font-bold">
									<span className="text-(--text)">{t("booking.summaryFields.total")}</span>
									<span className="text-lg text-(--gold)">{f.formatPrice(totalPrice)}</span>
								</div>
							</div>
							{notes && <p className="muted-sm">{notes}</p>}
							<div>
								<p className="block strong-sm mb-2">{t("booking.paymentMethod")}</p>
								<div className="grid grid-cols-2 gap-2">
									{PAYMENT_METHODS.map(([value, labelKey]) => (
										<button
											key={value}
											type="button"
											onClick={() => setPaymentMethod(value)}
											className={`cursor-pointer rounded-(--radius) border px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${optionClass(paymentMethod === value)}`}
										>
											{t(labelKey)}
										</button>
									))}
								</div>
							</div>
						</div>
					)}
				</div>

				<div className="flex gap-3 px-6 py-5 border-t border-(--border)">
					{step > 1 && (
						<button
							type="button"
							onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))}
							className="btn btn-secondary"
						>
							<ChevronLeft size={16} /> {t("common.back")}
						</button>
					)}
					<button
						type="button"
						onClick={() =>
							step === 4 ? void handleConfirm() : setStep((s) => (s < 4 ? ((s + 1) as Step) : s))
						}
						disabled={!canNext || loading}
						className="btn btn-primary flex-1"
					>
						{loading
							? t("booking.confirming")
							: step === 4
								? t("booking.confirmBooking")
								: t("common.next")}
						{step < 4 && !loading && <ChevronRight size={16} />}
					</button>
				</div>
			</DialogContent>
		</Dialog>
	)
}
