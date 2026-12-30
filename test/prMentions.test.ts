import { describe, expect, it } from 'vitest'
import { mapAzurePr } from '../src/main/azurePr'
import { encodeAuthorMention, showMentionNames } from '../src/renderer/src/lib/prMentions'

const ANA = 'ab12cd34-1111-4222-8333-444455556666'
const BIA = '12ab34cd-1111-4222-8333-444455556666'
const R = { org: 'o', project: 'p', repo: 'r' } as Parameters<typeof mapAzurePr>[0]

const pr = mapAzurePr(
  R,
  {
    pullRequestId: 1,
    title: 't',
    status: 'active',
    createdBy: { id: ANA, displayName: 'Ana (QA) Souza' },
    reviewers: [{ id: BIA, displayName: 'Bia' }]
  } as Parameters<typeof mapAzurePr>[1],
  []
)

describe('mentions on a host that tags by id', () => {
  it('sends the author by id, and leaves a longer name and an e-mail alone', () => {
    expect(encodeAuthorMention('# T\n\n@Ana (QA) Souza, see', pr)).toBe(`# T\n\n@<${ANA}>, see`)
    expect(encodeAuthorMention('@Ana (QA) Souzas x@Ana (QA) Souza', pr)).toBe('@Ana (QA) Souzas x@Ana (QA) Souza')
    expect(encodeAuthorMention('@ana', { author: 'ana' })).toBe('@ana')
  })

  it('shows names for the ids it knows, whatever their case', () => {
    expect(showMentionNames(`@<${ANA.toUpperCase()}> @<${BIA}>`, pr)).toBe('@Ana (QA) Souza @Bia')
    const other = '@<00000000-1111-4222-8333-444455556666>'
    expect(showMentionNames(other, pr)).toBe(other)
    expect(showMentionNames('@{55:ab} hi', { author: 'Caio', authorMention: '@{55:ab}' })).toBe('@Caio hi')
  })
})
