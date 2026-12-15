import { z } from "zod"

const webhookSchema = z.object({
	type: z.string().optional(),
	data: z
		.object({
			status: z.string().optional(),
			id: z.string().optional(),
		})
		.optional(),
})

export type PolarWebhookEvent = z.infer<typeof webhookSchema>

/** Parse a verified webhook body; null means the payload shape is invalid. */
export function parsePolarWebhook(body: string): PolarWebhookEvent | null {
	let json: unknown
	try {
		json = JSON.parse(body)
	} catch {
		return null
	}
	const parsed = webhookSchema.safeParse(json)
	return parsed.success ? parsed.data : null
}
