import { useSignIn } from "@clerk/tanstack-react-start"
import { createFileRoute, Link, useRouter } from "@tanstack/react-router"
import type { FormEvent } from "react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import AuthShell from "#/components/AuthShell"
import PasswordInput from "#/components/ui/PasswordInput"
import { showToast } from "#/components/ui/Toast"
import { validateNewPassword } from "#/lib/password"

export const Route = createFileRoute("/reset-password/")({ component: ResetPasswordPage })

function ResetPasswordPage() {
	const { t } = useTranslation()
	const [step, setStep] = useState<"email" | "reset">("email")
	const [email, setEmail] = useState("")
	const [code, setCode] = useState("")
	const [password, setPassword] = useState("")
	const [confirmPassword, setConfirmPassword] = useState("")
	const [loading, setLoading] = useState(false)
	const { signIn } = useSignIn()
	const router = useRouter()

	const handleSendCode = async (e: FormEvent) => {
		e.preventDefault()
		if (!signIn) return
		setLoading(true)
		try {
			const { error } = await signIn.create({ identifier: email })
			if (error) {
				showToast(error.message, "error")
				return
			}
			const result = await signIn.resetPasswordEmailCode.sendCode()
			if (result.error) {
				showToast(result.error.message, "error")
				return
			}
			setStep("reset")
			showToast(t("resetPassword.sentSuccess"), "success")
		} catch {
			showToast(t("resetPassword.sentFailed"), "error")
		} finally {
			setLoading(false)
		}
	}

	const handleReset = async (e: FormEvent) => {
		e.preventDefault()
		if (!signIn) return
		setLoading(true)
		try {
			const validationError = validateNewPassword(password, confirmPassword)
			if (validationError) {
				showToast(t(validationError), "error")
				return
			}
			const v = await signIn.resetPasswordEmailCode.verifyCode({ code })
			if (v.error) {
				showToast(v.error.message, "error")
				return
			}
			const s = await signIn.resetPasswordEmailCode.submitPassword({ password })
			if (s.error) {
				showToast(s.error.message, "error")
				return
			}
			if (signIn.status === "complete") {
				await signIn.finalize()
				showToast(t("resetPassword.resetSuccess"), "success")
				void router.navigate({ to: "/login" })
			} else {
				showToast(t("resetPassword.resetFailed"), "error")
			}
		} catch {
			showToast(t("resetPassword.resetFailed"), "error")
		} finally {
			setLoading(false)
		}
	}

	const backToEmail = () => {
		setCode("")
		setPassword("")
		setConfirmPassword("")
		setStep("email")
	}

	return (
		<AuthShell title={t("resetPassword.title")} subtitle={t("resetPassword.subtitle")}>
			{step === "reset" ? (
				<form onSubmit={(e) => void handleReset(e)} className="space-y-4">
					<p className="muted-sm">{t("resetPassword.checkEmail")}</p>
					<div>
						<label className="field-label" htmlFor="reset-code">
							{t("resetPassword.codeLabel")}
						</label>
						<input
							id="reset-code"
							type="text"
							inputMode="numeric"
							className="input"
							placeholder={t("resetPassword.codePlaceholder")}
							value={code}
							onChange={(e) => setCode(e.target.value)}
							required
							disabled={loading}
							autoComplete="one-time-code"
						/>
					</div>
					<div>
						<label className="field-label" htmlFor="reset-password">
							{t("resetPassword.newPasswordLabel")}
						</label>
						<PasswordInput
							id="reset-password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder={t("resetPassword.newPasswordPlaceholder")}
							autoComplete="new-password"
							required
							disabled={loading}
						/>
					</div>
					<div>
						<label className="field-label" htmlFor="reset-confirm-password">
							{t("resetPassword.confirmPasswordLabel")}
						</label>
						<PasswordInput
							id="reset-confirm-password"
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
							placeholder={t("resetPassword.confirmPasswordLabel")}
							autoComplete="new-password"
							required
							disabled={loading}
						/>
					</div>
					<button
						type="submit"
						disabled={loading}
						className="btn btn-primary mt-2 w-full justify-center py-3"
					>
						{loading ? t("resetPassword.resetting") : t("resetPassword.resetButton")}
					</button>
					<button
						type="button"
						onClick={backToEmail}
						disabled={loading}
						className="btn btn-ghost w-full justify-center"
					>
						{t("common.back")}
					</button>
				</form>
			) : (
				<form onSubmit={(e) => void handleSendCode(e)} className="space-y-4">
					<div>
						<label className="field-label" htmlFor="reset-email">
							{t("resetPassword.emailLabel")}
						</label>
						<input
							id="reset-email"
							type="email"
							className="input"
							placeholder={t("resetPassword.emailPlaceholder")}
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
							autoComplete="email"
						/>
					</div>
					<button
						type="submit"
						disabled={loading}
						className="btn btn-primary mt-2 w-full justify-center py-3"
					>
						{loading ? t("resetPassword.sending") : t("resetPassword.sendLink")}
					</button>
				</form>
			)}

			<div className="mt-6 border-t border-(--border) pt-5">
				<p className="muted-sm m-0">
					{t("resetPassword.rememberPassword")}{" "}
					<Link to="/login" className="font-semibold text-(--gold) hover:underline">
						{t("common.signIn")}
					</Link>
				</p>
			</div>
		</AuthShell>
	)
}
