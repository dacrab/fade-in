import { useSignUp } from "@clerk/tanstack-react-start"
import { createFileRoute, Link, useRouter } from "@tanstack/react-router"
import { useMutation } from "convex/react"
import type { FormEvent } from "react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { z } from "zod"
import AuthShell from "#/components/AuthShell"
import PasswordInput from "#/components/ui/PasswordInput"
import { showToast } from "#/components/ui/Toast"
import type { UserRole } from "#/types"
import { api } from "../../../convex/_generated/api"

const searchSchema = z.object({
	role: z.enum(["customer", "owner"]).optional(),
})

type StrengthKey = "weak" | "fair" | "good" | "strong"

const STRENGTH_STYLE: Record<StrengthKey, { bar: string; text: string }> = {
	weak: { bar: "bg-(--strength-weak)", text: "text-(--strength-weak)" },
	fair: { bar: "bg-(--strength-fair)", text: "text-(--strength-fair)" },
	good: { bar: "bg-(--strength-good)", text: "text-(--strength-good)" },
	strong: { bar: "bg-(--strength-strong)", text: "text-(--strength-strong)" },
}

const getStrength = (pw: string): { score: number; key: StrengthKey } => {
	if (!pw) return { score: 0, key: "weak" }
	let s = 0
	if (pw.length >= 8) s++
	if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++
	if (/\d/.test(pw)) s++
	if (/[^A-Za-z0-9]/.test(pw)) s++
	if (s <= 1) return { score: 1, key: "weak" }
	if (s === 2) return { score: 2, key: "fair" }
	if (s === 3) return { score: 3, key: "good" }
	return { score: 4, key: "strong" }
}

export const Route = createFileRoute("/register/")({
	validateSearch: searchSchema,
	component: RegisterPage,
})

function RegisterPage() {
	const { t } = useTranslation()
	const { role: roleParam } = Route.useSearch()
	const [name, setName] = useState("")
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [confirmPassword, setConfirmPassword] = useState("")
	const [role, setRole] = useState<UserRole>(roleParam ?? "customer")
	const [loading, setLoading] = useState(false)
	const { signUp } = useSignUp()
	const router = useRouter()
	const ensureCurrentUser = useMutation(api.users.ensureCurrentUser)

	const strength = getStrength(password)

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: sequential validation steps
	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault()
		if (password.length < 8) {
			showToast(t("errors.passwordLength"), "error")
			return
		}
		if (password !== confirmPassword) {
			showToast(t("errors.passwordMismatch"), "error")
			return
		}
		if (!signUp) return
		setLoading(true)
		try {
			const { error } = await signUp.create({
				emailAddress: email,
				password,
				firstName: name,
			})
			if (error) {
				showToast(error.message, "error")
				return
			}
			if (signUp.status === "complete") {
				await signUp.finalize()
				if (role === "owner") {
					// The Convex user record is created with role "customer"; promote
					// it so /business routes authorize immediately.
					try {
						await ensureCurrentUser({ role: "owner" })
					} catch {
						showToast(t("errors.registrationFailed"), "error")
						return
					}
				}
				showToast(t("auth.accountCreated"), "success")
				void router.navigate({ to: role === "owner" ? "/business/overview" : "/dashboard/overview" })
			} else {
				showToast(t("errors.registrationFailed"), "error")
			}
		} catch {
			showToast(t("errors.registrationFailed"), "error")
		} finally {
			setLoading(false)
		}
	}

	return (
		<AuthShell title={t("auth.registerTitle")} subtitle={t("auth.registerSubtitle")}>
			<div className="mb-6 grid grid-cols-2 gap-1 rounded-(--radius) border border-(--border) bg-(--bg) p-1">
				{(["customer", "owner"] as const).map((r) => (
					<button
						key={r}
						type="button"
						onClick={() => setRole(r)}
						className={`rounded-[3px] py-2 text-[12px] font-semibold transition-colors ${
							role === r
								? "bg-(--ink) text-(--bg)"
								: "text-(--text-muted) hover:bg-(--bg-card) hover:text-(--text)"
						}`}
					>
						{r === "customer" ? t("auth.roleCustomer") : t("auth.roleOwner")}
					</button>
				))}
			</div>

			<form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
				<div>
					<label className="field-label" htmlFor="reg-name">
						{t("auth.nameLabel")}
					</label>
					<input
						id="reg-name"
						className="input"
						placeholder={t("auth.namePlaceholder")}
						value={name}
						onChange={(e) => setName(e.target.value)}
						required
						autoComplete="name"
					/>
				</div>
				<div>
					<label className="field-label" htmlFor="reg-email">
						{t("auth.emailLabel")}
					</label>
					<input
						id="reg-email"
						type="email"
						className="input"
						placeholder={t("auth.emailPlaceholder")}
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						required
						autoComplete="email"
					/>
				</div>
				<div>
					<label className="field-label" htmlFor="reg-password">
						{t("auth.passwordLabel")}
					</label>
					<PasswordInput
						id="reg-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						placeholder={t("form.passwordMin")}
						autoComplete="new-password"
						required
					/>
					{password.length > 0 && (
						<div className="mt-2">
							<div className="flex gap-1">
								{[1, 2, 3, 4].map((i) => (
									<div
										key={i}
										className={`h-1 flex-1 rounded-full transition-colors duration-200 ${i <= strength.score ? STRENGTH_STYLE[strength.key].bar : "bg-(--border)"}`}
									/>
								))}
							</div>
							<p className={`mt-1 text-[11px] ${STRENGTH_STYLE[strength.key].text}`}>
								{t(`auth.strength.${strength.key}`)}
							</p>
						</div>
					)}
				</div>
				<div>
					<label className="field-label" htmlFor="reg-confirm">
						{t("auth.confirmPasswordLabel")}
					</label>
					<PasswordInput
						id="reg-confirm"
						value={confirmPassword}
						onChange={(e) => setConfirmPassword(e.target.value)}
						placeholder={t("auth.confirmPasswordPlaceholder")}
						autoComplete="new-password"
						required
					/>
					{confirmPassword.length > 0 && password !== confirmPassword && (
						<p className="mt-1 text-[11px] text-(--error)">{t("errors.passwordMismatch")}</p>
					)}
				</div>
				<button type="submit" disabled={loading} className="btn btn-primary w-full justify-center py-3">
					{loading ? t("auth.creatingAccount") : t("common.createAccount")}
				</button>
			</form>

			<p className="mt-4 text-[11px] leading-relaxed text-(--text-subtle)">
				{t("auth.agreeTerms")}{" "}
				<Link to="/terms" className="text-(--gold) hover:underline">
					{t("auth.terms")}
				</Link>{" "}
				{t("form.andSeparator")}{" "}
				<Link to="/privacy" className="text-(--gold) hover:underline">
					{t("auth.privacy")}
				</Link>
			</p>

			<div className="mt-5 border-t border-(--border) pt-5">
				<p className="muted-sm m-0">
					{t("auth.haveAccount")}{" "}
					<Link to="/login" className="font-semibold text-(--gold) hover:underline">
						{t("common.signIn")}
					</Link>
				</p>
			</div>
		</AuthShell>
	)
}
