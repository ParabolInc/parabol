import type {InspirationIssue} from '../../../../../integrations/platform/InspirationIssue'
import {formatIssueLinesForAI, formatIssuesForAI} from '../issuesForAI'

const issueWithDescription = (description: string): InspirationIssue => ({
  kind: 'Standup Response',
  title: 'Shipped the importer',
  reference: 'Standup, Dec 1',
  url: 'https://example.com/responses/1',
  updatedAt: new Date('2026-12-01'),
  description,
  isOwnWork: true
})

describe('issuesForAI', () => {
  it('cuts an excerpt before an emoji that straddles its limit', () => {
    const issue = issueWithDescription(`${'a'.repeat(399)}🚀 and the rest of the answer`)
    const issuesText = formatIssueLinesForAI([issue], ['S1'], new Set(['S1']))
    expect(issuesText.isWellFormed()).toBe(true)
    expect(issuesText).toContain(`> ${'a'.repeat(399)}…`)
  })

  it('keeps a joined emoji whole when cutting a body', () => {
    const family = '👨‍👩‍👧'
    const issue = issueWithDescription(`${'a'.repeat(1497)}${family} and more`)
    const issuesText = formatIssuesForAI([issue])
    expect(issuesText.isWellFormed()).toBe(true)
    expect(issuesText).toContain(`${'a'.repeat(1497)}…`)
    expect(issuesText).not.toContain('👨')
  })
})
