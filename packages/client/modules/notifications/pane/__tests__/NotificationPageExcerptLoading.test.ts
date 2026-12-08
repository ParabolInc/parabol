let mockMarkdownManagerLoadCount = 0

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../../shared/tiptap/serverMarkdownManager', () => {
  mockMarkdownManagerLoadCount += 1
  return {serverMarkdownManager: {instance: {lexer: () => []}}}
})

beforeAll(() => {
  Object.assign(globalThis, {__APP_VERSION__: '0.0.0'})
})

test('loading any Page or past-meeting pane, the excerpt Roots and their queries loads no editor code until the excerpt itself loads', async () => {
  await import('../PageAccessGrantedPane')
  await import('../PageAccessRequestedPane')
  await import('../PageMentionedPane')
  await import('../NotificationPageExcerptRoot')
  await import('../NotificationPageExcerpt')
  await import('../PageMentionExcerpt')
  await import('../../history/PastMeetingPane')
  await import('../../history/PastMeetingSummaryExcerptRoot')
  await import('../../history/PastMeetingSummaryExcerpt')
  expect(mockMarkdownManagerLoadCount).toBe(0)
  await import('../PageMentionExcerptBlocks')
  expect(mockMarkdownManagerLoadCount).toBe(1)
})
