import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery } from "convex/react"
import { useTranslation } from "react-i18next"
import { CrudListPage } from "#/components/ui/CrudListPage"
import { FormActions } from "#/components/ui/FormActions"
import { RowActions } from "#/components/ui/RowActions"
import { useBusinessOutlet } from "#/hooks/useBusinessOutlet"
import { useCrudForm } from "#/hooks/useCrudForm"
import { useFormatters } from "#/hooks/useFormatters"
import { api } from "../../../convex/_generated/api"
import type { Id } from "../../../convex/_generated/dataModel"
import { definedPatch } from "../../../convex/lib/definedPatch"
import { SERVICE_CATEGORIES, type ServiceCategory } from "../../../convex/validators"

export const Route = createFileRoute("/business/services")({ component: BusinessServices })

interface ServiceForm {
	name: string
	description: string
	price: string
	durationMinutes: string
	category: ServiceCategory
}

const EMPTY_FORM: ServiceForm = {
	name: "",
	description: "",
	price: "",
	durationMinutes: "30",
	category: "haircut",
}

function BusinessServices() {
	const { t } = useTranslation()
	const f = useFormatters()
	const { shop } = useBusinessOutlet()
	const services = useQuery(api.services.listByShop, shop ? { barbershopId: shop._id } : "skip")

	const createService = useMutation(api.services.create)
	const updateService = useMutation(api.services.update)
	const removeService = useMutation(api.services.remove)

	const crud = useCrudForm<ServiceForm, Id<"services">>({
		empty: EMPTY_FORM,
		save: (form, editId) => {
			if (!shop) return null
			const payload = {
				name: form.name,
				price: Math.round(Number.parseFloat(form.price) * 100),
				durationMinutes: Number.parseInt(form.durationMinutes, 10),
				category: form.category,
				...definedPatch({ description: form.description || undefined }),
			}
			return editId
				? updateService({ id: editId, ...payload })
				: createService({ barbershopId: shop._id, ...payload })
		},
		remove: (id) => removeService({ id }),
		messages: {
			saved: t("business.services.saved"),
			removed: t("business.services.removed"),
			failed: t("errors.serviceFailed"),
		},
	})

	return (
		<CrudListPage
			title={t("business.services.title")}
			addLabel={t("business.services.addService")}
			showForm={crud.showForm}
			onToggleForm={crud.toggleForm}
			formTitle={crud.editId ? t("business.services.editService") : t("business.services.newService")}
			form={
				<form onSubmit={(e) => void crud.submit(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
					<div className="sm:col-span-2">
						<label className="field-label" htmlFor="svc-name">
							{t("form.nameStar")}
						</label>
						<input
							className="input"
							id="svc-name"
							placeholder={t("business.services.namePlaceholder")}
							value={crud.form.name}
							onChange={crud.setField("name")}
							required
						/>
					</div>
					<div>
						<label className="field-label" htmlFor="svc-price">
							{t("form.priceLabel")} *
						</label>
						<input
							className="input"
							type="number"
							step="0.01"
							min="0.01"
							placeholder="15.00"
							value={crud.form.price}
							onChange={crud.setField("price")}
							required
						/>
					</div>
					<div>
						<label className="field-label" htmlFor="svc-duration">
							{t("form.durationLabel")} *
						</label>
						<input
							className="input"
							type="number"
							min="5"
							step="5"
							placeholder="30"
							value={crud.form.durationMinutes}
							onChange={crud.setField("durationMinutes")}
							required
						/>
					</div>
					<div>
						<label className="field-label" htmlFor="svc-category">
							{t("form.categoryLabel")}
						</label>
						<select
							id="svc-category"
							className="input"
							value={crud.form.category}
							onChange={crud.setField("category")}
						>
							{SERVICE_CATEGORIES.map((c) => (
								<option key={c} value={c}>
									{t(`business.services.categories.${c}`)}
								</option>
							))}
						</select>
					</div>
					<div className="sm:col-span-2">
						<label className="field-label" htmlFor="svc-desc">
							{t("form.descriptionLabel")}
						</label>
						<input
							className="input"
							placeholder={t("form.optional")}
							value={crud.form.description}
							onChange={crud.setField("description")}
						/>
					</div>
					<FormActions
						submitLabel={crud.editId ? t("common.save") : t("business.services.addService")}
						onCancel={crud.reset}
						className="sm:col-span-2 flex gap-3"
						saving={crud.saving}
					/>
				</form>
			}
			loading={services === undefined}
			empty={services?.length === 0}
			emptyText={t("business.services.noServices")}
		>
			{services?.map((svc) => (
				<div key={svc._id} className="flex items-center gap-4 py-4 group">
					<div className="flex-1 min-w-0">
						<div className="main-sm">{svc.name}</div>
						<div className="field-hint">
							{svc.durationMinutes} {t("common.min")} · {t(`business.services.categories.${svc.category}`)}
						</div>
					</div>
					<div className="text-sm font-medium text-(--gold)">{f.formatPrice(svc.price)}</div>
					<RowActions
						onEdit={() =>
							crud.edit(svc._id, {
								name: svc.name,
								description: svc.description ?? "",
								price: (svc.price / 100).toFixed(2),
								durationMinutes: String(svc.durationMinutes),
								category: svc.category,
							})
						}
						onDelete={() => void crud.removeRecord(svc._id)}
					/>
				</div>
			))}
		</CrudListPage>
	)
}
