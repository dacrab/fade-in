import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery } from "convex/react"
import { useTranslation } from "react-i18next"
import { TimeOffSection } from "#/components/TimeOffSection"
import { CrudListPage } from "#/components/ui/CrudListPage"
import { FormActions } from "#/components/ui/FormActions"
import { RowActions } from "#/components/ui/RowActions"
import { useBusinessOutlet } from "#/hooks/useBusinessOutlet"
import { useCrudForm } from "#/hooks/useCrudForm"
import { api } from "#convex/_generated/api"
import type { Id } from "#convex/_generated/dataModel"
import { definedPatch } from "#convex/lib/definedPatch"

export const Route = createFileRoute("/business/barbers")({ component: BusinessBarbers })

interface BarberForm {
	name: string
	bio: string
	specializations: string
	accountEmail: string
}
const EMPTY: BarberForm = { name: "", bio: "", specializations: "", accountEmail: "" }

function BusinessBarbers() {
	const { t } = useTranslation()
	const { shop } = useBusinessOutlet()
	const barbers = useQuery(api.barbers.listByShop, shop ? { barbershopId: shop._id } : "skip")
	const timeOff = useQuery(api.timeOff.listForShop, shop ? { barbershopId: shop._id } : "skip")

	const createBarber = useMutation(api.barbers.create)
	const updateBarber = useMutation(api.barbers.update)
	const removeBarber = useMutation(api.barbers.remove)

	const crud = useCrudForm<BarberForm, Id<"barbers">>({
		empty: EMPTY,
		save: (form, editId) => {
			if (!shop) return null
			const payload = {
				name: form.name,
				specializations: form.specializations
					.split(",")
					.map((s) => s.trim())
					.filter(Boolean),
				...definedPatch({
					bio: form.bio || undefined,
					accountEmail: form.accountEmail.trim() || undefined,
				}),
			}
			return editId
				? updateBarber({ id: editId, ...payload })
				: createBarber({ barbershopId: shop._id, ...payload })
		},
		remove: (id) => removeBarber({ id }),
		messages: {
			saved: t("business.barbers.saved"),
			removed: t("business.barbers.removed"),
			failed: t("errors.barberFailed"),
		},
	})

	return (
		<>
			<CrudListPage
				title={t("business.barbers.title")}
				addLabel={t("business.barbers.addBarber")}
				showForm={crud.showForm}
				onToggleForm={crud.toggleForm}
				formTitle={crud.editId ? t("common.edit") : t("business.barbers.addBarber")}
				form={
					<form onSubmit={(e) => void crud.submit(e)} className="space-y-5">
						<div>
							<label className="field-label" htmlFor="barber-name">
								{t("form.nameStar")}
							</label>
							<input
								id="barber-name"
								className="input"
								placeholder={t("business.barbers.namePlaceholder")}
								value={crud.form.name}
								onChange={crud.setField("name")}
								required
							/>
						</div>
						<div>
							<label className="field-label" htmlFor="barber-specs">
								{t("business.barbers.specializationsLabel")}
							</label>
							<input
								id="barber-specs"
								className="input"
								placeholder={t("business.barbers.specializationsPlaceholder")}
								value={crud.form.specializations}
								onChange={crud.setField("specializations")}
							/>
						</div>
						<div>
							<label className="field-label" htmlFor="barber-account-email">
								{t("business.barbers.accountEmailLabel")}
							</label>
							<input
								id="barber-account-email"
								type="email"
								className="input"
								placeholder={t("business.barbers.accountEmailPlaceholder")}
								value={crud.form.accountEmail}
								onChange={crud.setField("accountEmail")}
							/>
							<p className="field-hint">{t("business.barbers.accountEmailHint")}</p>
						</div>
						<div>
							<label className="field-label" htmlFor="barber-bio">
								{t("form.descriptionLabel")}
							</label>
							<textarea
								id="barber-bio"
								className="input resize-none"
								rows={2}
								placeholder={t("business.barbers.bioPlaceholder")}
								value={crud.form.bio}
								onChange={crud.setField("bio")}
							/>
						</div>
						<FormActions
							submitLabel={crud.editId ? t("common.save") : t("business.barbers.addBarber")}
							onCancel={crud.reset}
							saving={crud.saving}
						/>
					</form>
				}
				loading={barbers === undefined}
				empty={barbers?.length === 0}
				emptyText={t("business.barbers.noBarbers")}
			>
				{barbers?.map((b) => (
					<div key={b._id} className="flex items-center gap-4 py-4 group">
						<div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-medium text-(--gold) flex-shrink-0 bg-(--gold)/10">
							{b.name.charAt(0)}
						</div>
						<div className="flex-1 min-w-0">
							<div className="main-sm flex items-center gap-2">
								{b.name}
								{b.userId && (
									<span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-(--gold)/10 text-(--gold)">
										{t("business.barbers.linked")}
									</span>
								)}
							</div>
							{b.specializations.length > 0 && (
								<div className="field-hint">{b.specializations.join(", ")}</div>
							)}
							{b.bio && <div className="subtle-xs truncate mt-0.5">{b.bio}</div>}
						</div>
						<RowActions
							onEdit={() =>
								crud.edit(b._id, {
									name: b.name,
									bio: b.bio ?? "",
									specializations: b.specializations.join(", "),
									accountEmail: "",
								})
							}
							onDelete={() => void crud.removeRecord(b._id)}
						/>
					</div>
				))}
			</CrudListPage>
			{shop && (
				<div className="mx-auto w-full max-w-4xl px-5 pb-10">
					<TimeOffSection barbershopId={shop._id} barbers={barbers} rows={timeOff} />
				</div>
			)}
		</>
	)
}
