import { createFileRoute } from "@tanstack/react-router"
import LegalPage from "#/components/LegalPage"

export const Route = createFileRoute("/terms/")({ component: TermsPage })

const SECTIONS = ["acceptance", "services", "accounts", "bookings", "liability", "changes"] as const

function TermsPage() {
	return <LegalPage namespace="terms" titleKey="legal.termsTitle" sections={SECTIONS} />
}
