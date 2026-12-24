export type StrengthKey = "weak" | "fair" | "good" | "strong"

const MIN_PASSWORD_LENGTH = 8

/** Returns the i18n error key when a new password/confirmation pair is invalid. */
export function validateNewPassword(
	password: string,
	confirmation: string,
): "errors.passwordLength" | "errors.passwordMismatch" | null {
	if (password.length < MIN_PASSWORD_LENGTH) return "errors.passwordLength"
	if (password !== confirmation) return "errors.passwordMismatch"
	return null
}

export function passwordStrength(password: string): { score: number; key: StrengthKey } {
	if (!password) return { score: 0, key: "weak" }
	let score = 0
	if (password.length >= MIN_PASSWORD_LENGTH) score++
	if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++
	if (/\d/.test(password)) score++
	if (/[^A-Za-z0-9]/.test(password)) score++
	const key: StrengthKey =
		score >= 4 ? "strong" : score === 3 ? "good" : score === 2 ? "fair" : "weak"
	return { score: Math.max(1, score), key }
}
