import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import type {Environment, GraphQLResponse} from 'relay-runtime'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import renderInEnvironment from '../../../../mutations/__tests__/renderInEnvironment'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import WhatsNewPaneRoot from '../WhatsNewPaneRoot'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../WhatsNewPane', () => ({
  __esModule: true,
  default: ({whatsNewEntry}: {whatsNewEntry: {id: string}}) => (
    <h2 data-whats-new-pane={whatsNewEntry.id} />
  )
}))

const viewerId = 'user1'
const makeEntry = (id: string) => ({
  id,
  title: `Title of ${id}`,
  body: [`A paragraph of ${id}`],
  imageUrl: `/static/${id}.png`,
  thumbnailUrl: `/static/${id}-thumbnail.png`,
  imageAlt: `An image of ${id}`,
  media: null,
  actionLabel: 'Try it',
  actionPath: '/pages',
  createdAt: '2026-11-23T09:00:00.000Z',
  expiresAt: '2026-12-23T09:00:00.000Z',
  readAt: null
})
const embedBlocksEntry = makeEntry('WhatsNew:embedBlocks')
const darkModeEntry = makeEntry('WhatsNew:darkMode')
const viewerAnswer = (
  unreadNotificationCount: number,
  whatsNew: ReturnType<typeof makeEntry>[]
): GraphQLResponse => ({data: {viewer: {id: viewerId, unreadNotificationCount, whatsNew}}})

let environment: Environment
let answer: (response: GraphQLResponse) => void
let unmountRoot: (() => Promise<void>) | null
let consoleError: jest.SpyInstance

const renderRoot = async (whatsNewEntryId: string) => {
  unmountRoot = await renderInEnvironment(
    environment,
    <WhatsNewPaneRoot whatsNewEntryId={whatsNewEntryId} />
  )
}

const answerAndSettle = async (response: GraphQLResponse) => {
  await act(async () => answer(response))
}

const shownEntryId = () =>
  document.querySelector('[data-whats-new-pane]')?.getAttribute('data-whats-new-pane') ?? null

const unreadCountInStore = () =>
  environment.getStore().getSource().get(viewerId)?.unreadNotificationCount

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  const handAnswered = createHandAnsweredEnvironment({})
  environment = Object.assign(handAnswered.environment, {retries: new Set<() => void>()})
  answer = handAnswered.answer
  unmountRoot = null
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  try {
    await unmountRoot?.()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
    jest.clearAllTimers()
    jest.useRealTimers()
  }
})

test('shows the entry the URL names', async () => {
  await renderRoot(darkModeEntry.id)
  await answerAndSettle(viewerAnswer(2, [embedBlocksEntry, darkModeEntry]))
  expect(shownEntryId()).toBe(darkModeEntry.id)
})

test('an entry not in the viewer’s list is not found', async () => {
  await renderRoot('WhatsNew:fromAnOldLink')
  await answerAndSettle(viewerAnswer(2, [embedBlocksEntry, darkModeEntry]))
  expect(shownEntryId()).toBeNull()
  expect(document.body.textContent).toBe('That update isn’t available anymore.')
})

test('a refresh updates the unread count', async () => {
  await renderRoot(embedBlocksEntry.id)
  await answerAndSettle(viewerAnswer(3, [embedBlocksEntry]))
  expect(unreadCountInStore()).toBe(3)
  await unmountRoot!()
  await renderRoot(embedBlocksEntry.id)
  expect(shownEntryId()).toBe(embedBlocksEntry.id)
  await answerAndSettle(viewerAnswer(2, []))
  expect(unreadCountInStore()).toBe(2)
  expect(shownEntryId()).toBeNull()
  expect(document.body.textContent).toBe('That update isn’t available anymore.')
})

test('a refresh stores the expiry the Inbox reads for an entry', async () => {
  await renderRoot(darkModeEntry.id)
  await answerAndSettle(viewerAnswer(2, [embedBlocksEntry, darkModeEntry]))
  expect(environment.getStore().getSource().get(embedBlocksEntry.id)?.expiresAt).toBe(
    '2026-12-23T09:00:00.000Z'
  )
})
