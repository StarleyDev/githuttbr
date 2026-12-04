import { JSON_SCHEMA, load } from 'js-yaml'
import type { CiDispatchInput } from '../shared/types'

/**
 * The typed inputs a GitHub workflow asks for when started by hand
 * (`on.workflow_dispatch.inputs`), read from the workflow file itself. A file
 * that does not parse, or has no such trigger, asks for nothing — GitHub then
 * says for itself whether it can be started.
 */
export function parseDispatchInputs(yamlText: string): CiDispatchInput[] {
  let doc: unknown
  try {
    doc = load(yamlText, { schema: JSON_SCHEMA })
  } catch {
    return []
  }
  if (!doc || typeof doc !== 'object') return []
  // A YAML 1.1 reader turns a bare `on:` key into the boolean true.
  const triggers = (doc as Record<string, unknown>).on ?? (doc as Record<string, unknown>)['true']
  if (!triggers || typeof triggers !== 'object' || Array.isArray(triggers)) return []
  const dispatch = (triggers as Record<string, unknown>).workflow_dispatch
  if (!dispatch || typeof dispatch !== 'object') return []
  const inputs = (dispatch as Record<string, unknown>).inputs
  if (!inputs || typeof inputs !== 'object') return []
  return Object.entries(inputs as Record<string, unknown>).map(([name, raw]) => {
    const spec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
    const type = spec.type === 'boolean' || spec.type === 'choice' || spec.type === 'number' || spec.type === 'environment' ? spec.type : 'string'
    const options = Array.isArray(spec.options) ? spec.options.map(String) : undefined
    return {
      name,
      type,
      required: spec.required === true,
      ...(typeof spec.description === 'string' ? { description: spec.description } : {}),
      ...(spec.default !== undefined && spec.default !== null ? { default: String(spec.default) } : {}),
      ...(options ? { options } : {})
    }
  })
}
