import { describe, expect, it } from 'vitest'
import { defaultAIConfig, type AIAccount } from '../src/shared/types'
import { migrateAIConfig, newAccount } from '../src/shared/aiAccounts'
import {
  applyStartAccount,
  buildStartAccount,
  getInUseKey,
  getWorkingAccount,
  pickInstalledModel
} from '../src/renderer/src/lib/aiStart'

const fresh = (): ReturnType<typeof migrateAIConfig> => migrateAIConfig(defaultAIConfig())
const plan = { way: 'plan', cli: 'claude', label: 'Claude', cliPath: '', model: '' } as const
const key = { way: 'key', provider: 'xai', apiKey: ' demo ', endpoint: '', model: '' } as const

describe('first AI setup', () => {
  it('a new install has nothing answering, and what is set up answers', () => {
    const ai = fresh()
    expect(getWorkingAccount(ai)).toBeNull()
    const next = applyStartAccount({ ...ai, enabled: false }, buildStartAccount(ai.accounts, plan))
    expect(next.enabled).toBe(true)
    expect(getWorkingAccount(next)).toMatchObject({ provider: 'cli', cli: 'claude', subscription: true, label: 'Claude' })
  })

  it('keeps every other account, and reuses the one already there', () => {
    const one = applyStartAccount(fresh(), buildStartAccount([], key))
    const two = applyStartAccount(one, buildStartAccount(one.accounts, plan))
    expect(two.accounts.map((a) => a.provider)).toEqual(['openai', 'xai', 'cli'])
    expect(two.defaultAccountId).toBe(two.accounts[2].id)
    const back = applyStartAccount(two, buildStartAccount(two.accounts, { ...key, model: 'grok-4.5' }))
    expect(back.accounts).toHaveLength(3)
    expect(back.defaultAccountId).toBe(one.defaultAccountId)
    expect(getWorkingAccount(back)?.model).toBe('grok-4.5')
  })

  it('fills in what the choice leaves empty, and only claims a subscription it can check', () => {
    expect(buildStartAccount([], key)).toMatchObject({ apiKey: 'demo', endpoint: 'https://api.grok.com/v1', model: 'grok-4.3' })
    expect(buildStartAccount([], { ...plan, cli: 'gemini' }).subscription).toBeUndefined()
  })

  it('never drops an account that only looks like the starter because its key cannot be read', () => {
    const saved = applyStartAccount(fresh(), buildStartAccount([], { ...key, provider: 'openai' }))
    const locked = { ...saved, accounts: saved.accounts.filter((a) => a.id === saved.defaultAccountId).map((a) => ({ ...a, apiKey: '' })) }
    const next = applyStartAccount(locked, buildStartAccount(locked.accounts, plan))
    expect(next.accounts.map((a) => a.id)).toContain(saved.defaultAccountId)
  })

  it('keeps a saved account whose key cannot be read, the only one included', () => {
    const saved = applyStartAccount(fresh(), buildStartAccount([], key))
    const locked = { ...saved, accounts: saved.accounts.map((a) => ({ ...a, apiKey: '' })) }
    expect(getWorkingAccount(locked)).toBeNull()
    const next = applyStartAccount(locked, buildStartAccount(locked.accounts, plan))
    expect(next.accounts.map((a) => a.provider)).toEqual(['openai', 'xai', 'cli'])
  })

  it('claims a subscription, a key or this computer only when the account shows it', () => {
    const custom = (endpoint: string, apiKey = ''): AIAccount => ({ ...newAccount([], 'custom'), endpoint, apiKey })
    expect(getInUseKey({ ...newAccount([], 'cli'), subscription: true })).toBe('aiStart.usingPlan')
    expect(getInUseKey({ ...newAccount([], 'cli'), subscription: undefined })).toBe('aiStart.usingOther')
    expect(getInUseKey(newAccount([], 'ollama'))).toBe('aiStart.usingLocal')
    expect(getInUseKey({ ...newAccount([], 'ollama'), endpoint: 'http://gpu.example.com:11434/v1' })).toBe('aiStart.usingOther')
    expect(getInUseKey(custom('http://localhost:1234/v1'))).toBe('aiStart.usingLocal')
    expect(getInUseKey(custom('https://localhost.example.com/v1', 'demo'))).toBe('aiStart.usingKey')
  })

  it('uses a model Ollama really has', () => {
    expect(pickInstalledModel('llama3.2', ['qwen2.5-coder:7b'])).toBe('qwen2.5-coder:7b')
    expect(pickInstalledModel('llama3.2', ['a', 'llama3.2:latest'])).toBe('llama3.2')
    expect(pickInstalledModel('llama3.2', undefined)).toBe('llama3.2')
  })
})
