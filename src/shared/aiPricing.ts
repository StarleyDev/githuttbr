/**
 * Public list prices, in US dollars per million tokens, for the cost estimate.
 *
 * Copied from each vendor's own pricing page (Anthropic, OpenAI, Google, xAI:
 * checked 2026-12-27). A model that is not here has **no** price rather than a
 * guessed one: the screen says "no price" and still counts its tokens, which is
 * honest, where US$ 0.00 is not.
 */

export interface ModelPrice {
  input: number
  output: number
}

interface PriceEntry extends ModelPrice {
  model: string
  /** Prefix match, for names that carry a size or a date the price does not depend on. */
  family?: boolean
  /** Above this many prompt tokens the whole request is billed at `long`. */
  longFrom?: number
  long?: ModelPrice
  /** An announced price change: from this local day on, `next` applies. */
  nextFrom?: string
  next?: ModelPrice
}

const p = (model: string, input: number, output: number, extra: Partial<PriceEntry> = {}): PriceEntry => ({
  model,
  input,
  output,
  ...extra
})

const PRICES: readonly PriceEntry[] = [
  // Anthropic
  p('claude-fable-5.2', 8, 40),
  p('claude-fable-5.1', 10, 50),
  p('claude-fable-5', 10, 50),
  p('claude-opus-5.6', 4, 20),
  p('claude-opus-5.5', 4, 20),
  p('claude-opus-5', 5, 25),
  p('claude-opus-4.8', 5, 25),
  p('claude-opus-4.7', 5, 25),
  p('claude-opus-4.6', 5, 25),
  p('claude-opus-4.5', 5, 25),
  p('claude-opus-4.1', 15, 75),
  p('claude-opus-4', 15, 75),
  p('claude-sonnet-5.6', 2, 10),
  p('claude-sonnet-5.5', 2, 10),
  p('claude-sonnet-5', 2, 10),
  p('claude-sonnet-4.6', 3, 15),
  p('claude-sonnet-4.5', 3, 15),
  p('claude-sonnet-4', 3, 15),
  p('claude-haiku-5.5', 0.1, 0.5, { longFrom: 100_000, long: { input: 0.5, output: 2.5 } }),
  p('claude-haiku-4.5', 1, 5),
  p('claude-3.5-haiku', 0.8, 4),
  p('claude-3.5-sonnet', 3, 15),
  p('claude-3.7-sonnet', 3, 15),
  // OpenAI
  p('gpt-6.3-astra', 8, 40),
  p('gpt-6.2-astra', 8, 40),
  p('gpt-6.2-sol', 2, 10),
  p('gpt-6.1-sol', 2, 10),
  p('gpt-6.1-terra', 1, 5),
  p('gpt-6-astra', 10, 50),
  p('gpt-6-sol', 2, 10),
  p('gpt-6-luna', 0.1, 0.5),
  p('gpt-5.6-sol', 5, 30),
  p('gpt-5.6-terra', 2, 12),
  p('gpt-5.6-luna', 0.2, 1.2),
  p('gpt-5.5-pro', 30, 180),
  p('gpt-5.5', 5, 30),
  p('gpt-5.4-pro', 30, 180),
  p('gpt-5.4-mini', 0.75, 4.5),
  p('gpt-5.4-nano', 0.2, 1.25),
  p('gpt-5.4', 2.5, 15),
  p('gpt-5.2', 1.75, 14),
  p('gpt-5.1', 1.25, 10),
  p('gpt-4.1-mini', 0.4, 1.6),
  p('gpt-4.1', 2, 8),
  p('gpt-4o-mini', 0.15, 0.6),
  p('gpt-4o', 2.5, 10),
  // Google. Flash is on a launch price until the end of 2026.
  p('gemini-4-carbon', 4, 20),
  p('gemini-4-neon', 3, 15),
  p('gemini-4-hydrogen', 1.5, 7.5),
  p('gemini-helium', 1.5, 7.5),
  p('gemini-3.8-flash', 0.75, 3.75, { nextFrom: '2027-01-01', next: { input: 1.5, output: 7.5 } }),
  p('gemini-3.6-flash', 0.75, 3.75, { nextFrom: '2027-01-01', next: { input: 1.5, output: 7.5 } }),
  p('gemini-3.5-flash-lite', 0.3, 2.5),
  p('gemini-3.1-flash-lite', 0.25, 1.5),
  p('gemini-3.1-pro', 2, 12, { longFrom: 200_000, long: { input: 4, output: 18 } }),
  // Retired, but still answered: Google routes them to 3.8 Flash and 3.5 Flash-Lite, at those prices.
  p('gemini-2.5-pro', 0.75, 3.75, { nextFrom: '2027-01-01', next: { input: 1.5, output: 7.5 } }),
  p('gemini-2.5-flash', 0.3, 2.5),
  // xAI. From a 200k-token prompt on (that one included), the whole request costs double.
  p('grok-4.7', 2, 6, { longFrom: 199_999, long: { input: 4, output: 12 } }),
  p('grok-4.6', 2, 6, { longFrom: 199_999, long: { input: 4, output: 12 } }),
  p('grok-4.5', 2, 6, { longFrom: 199_999, long: { input: 4, output: 12 } }),
  p('grok-4.3', 1.25, 2.5, { longFrom: 199_999, long: { input: 2.5, output: 5 } }),
  p('grok-4.20', 1.25, 2.5, { family: true, longFrom: 199_999, long: { input: 2.5, output: 5 } }),
  // Groq and Mistral
  p('llama-3.3-70b', 0.59, 0.79, { family: true }),
  p('llama-3.1-8b', 0.05, 0.08, { family: true }),
  p('mixtral-8x7b', 0.24, 0.24, { family: true }),
  p('mistral-small', 0.2, 0.6, { family: true }),
  p('mistral-medium', 0.4, 2, { family: true }),
  p('mistral-large', 2, 6, { family: true }),
  p('codestral', 0.3, 0.9, { family: true })
]

/** Vendors write the same model as `4.5` and `4-5`; one spelling to compare. */
const normalizeModel = (model: string): string => model.trim().toLowerCase().replace(/\./g, '-')

/**
 * What may follow a model's name without changing its price: nothing, a release
 * date, `latest`/`preview`, or a gateway's `:tag` / `@version`. Anything else
 * (`-pro`, `-fast`, a newer minor version) is another model with another price.
 */
const SAME_MODEL_SUFFIX = /^(?:$|[:@]|-(?:latest|preview)(?:$|[-:@])|-20\d{2}-?\d{2}-?\d{2}(?:$|[-:@]))/

function matchesEntry(model: string, entry: PriceEntry): boolean {
  const name = normalizeModel(entry.model)
  const at = model.indexOf(name)
  // A provider or region prefix is fine (`openai/`, `us-anthropic-`), a longer word is not.
  if (at < 0 || (at > 0 && !/[/-]/.test(model[at - 1]))) return false
  return entry.family === true || SAME_MODEL_SUFFIX.test(model.slice(at + name.length))
}

/** The list price of one call to a model, or null when it is not known. `day` is 'YYYY-MM-DD'. */
export function getModelPrice(model: string, promptTokens: number, day: string): ModelPrice | null {
  const wanted = normalizeModel(model)
  const entry = PRICES.find((e) => matchesEntry(wanted, e))
  if (!entry) return null
  if (entry.long && entry.longFrom !== undefined && promptTokens > entry.longFrom) return entry.long
  if (entry.next && entry.nextFrom && day >= entry.nextFrom) return entry.next
  return { input: entry.input, output: entry.output }
}

/** Estimated dollars for one call, or null when the model has no known price. */
export function estimateAICost(
  model: string,
  usage: { promptTokens: number; completionTokens: number },
  day: string
): number | null {
  const price = getModelPrice(model, usage.promptTokens, day)
  if (!price) return null
  return (usage.promptTokens * price.input + usage.completionTokens * price.output) / 1_000_000
}
