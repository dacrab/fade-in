import { createFileRoute } from "@tanstack/react-router"
import LegalPage from "#/components/LegalPage"

export const Route = createFileRoute("/privacy/")({ component: PrivacyPage })

const SECTIONS = ["collection", "usage", "sharing", "security", "rights", "contact"] as const

function PrivacyPage() {
	return <LegalPage namespace="privacy" titleKey="legal.privacyTitle" sections={SECTIONS} />
}
