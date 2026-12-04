import {formatIssueLinesForAI} from '../../graphql/public/mutations/helpers/issuesForAI'
import type {InspirationIssue} from '../../integrations/platform/InspirationIssue'
import OpenAIServerManager from '../OpenAIServerManager'

const standupResponse: InspirationIssue = {
  kind: 'Standup Response',
  title: 'Shipped the importer',
  reference: 'Standup, Dec 1',
  url: 'https://example.com/responses/1',
  updatedAt: new Date('2026-12-01'),
  description: `${'a'.repeat(399)}🚀 and the rest of the answer`,
  isOwnWork: true
}

describe('OpenAIServerManager', () => {
  const originalApiKey = process.env.OPEN_AI_API_KEY
  const fetchSpy = jest.spyOn(globalThis, 'fetch')
  beforeEach(() => {
    process.env.OPEN_AI_API_KEY = 'test-key'
    fetchSpy.mockImplementation(
      async () =>
        new Response(JSON.stringify({choices: [{message: {content: '{"items": []}'}}]}), {
          headers: {'content-type': 'application/json'}
        })
    )
  })
  afterAll(() => {
    process.env.OPEN_AI_API_KEY = originalApiKey
    fetchSpy.mockRestore()
  })

  it('sends an excerpt cut through an emoji as well-formed text', async () => {
    const issuesText = formatIssueLinesForAI([standupResponse], ['S1'], new Set(['S1']))
    expect(issuesText.isWellFormed()).toBe(false)

    await new OpenAIServerManager().generateRetroDrafts(
      issuesText,
      [{question: 'What went well?', description: ''}],
      'Dana',
      3
    )
    const [, init] = fetchSpy.mock.calls[0]!
    const {messages} = JSON.parse(init!.body as string) as {messages: {content: string}[]}
    expect(messages[0]!.content.isWellFormed()).toBe(true)
  })
})
