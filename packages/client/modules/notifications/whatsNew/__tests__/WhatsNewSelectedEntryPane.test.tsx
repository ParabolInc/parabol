import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, Suspense} from 'react'
import {loadQuery} from 'react-relay'
import type {Environment, GraphQLResponse} from 'relay-runtime'
import whatsNewPaneQuery, {
  type WhatsNewPaneQuery
} from '../../../../__generated__/WhatsNewPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import renderInEnvironment from '../../../../mutations/__tests__/renderInEnvironment'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import WhatsNewSelectedEntryPane from '../WhatsNewSelectedEntryPane'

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
const viewerAnswer: GraphQLResponse = {
  data: {
    viewer: {id: viewerId, unreadNotificationCount: 2, whatsNew: [embedBlocksEntry, darkModeEntry]}
  }
}

let environment: Environment
let answer: (response: GraphQLResponse) => void
let unmountPane: (() => Promise<void>) | null
let consoleError: jest.SpyInstance

const renderPaneAnswered = async (whatsNewEntryId: string) => {
  const queryRef = loadQuery<WhatsNewPaneQuery>(environment, whatsNewPaneQuery, {})
  unmountPane = await renderInEnvironment(
    environment,
    <Suspense fallback={null}>
      <WhatsNewSelectedEntryPane queryRef={queryRef} whatsNewEntryId={whatsNewEntryId} />
    </Suspense>
  )
  await act(async () => answer(viewerAnswer))
}

const shownEntryId = () =>
  document.querySelector('[data-whats-new-pane]')?.getAttribute('data-whats-new-pane') ?? null

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  const handAnswered = createHandAnsweredEnvironment({})
  environment = handAnswered.environment
  answer = handAnswered.answer
  unmountPane = null
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  try {
    await unmountPane?.()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

test('shows the entry the URL names', async () => {
  await renderPaneAnswered(darkModeEntry.id)
  expect(shownEntryId()).toBe(darkModeEntry.id)
})

test('an entry not in the viewer’s list is not found', async () => {
  await renderPaneAnswered('WhatsNew:fromAnOldLink')
  expect(shownEntryId()).toBeNull()
  expect(document.body.textContent).toBe('That update isn’t available anymore.')
})

test('the answer stores the expiry the Inbox reads for an entry', async () => {
  await renderPaneAnswered(darkModeEntry.id)
  expect(environment.getStore().getSource().get(embedBlocksEntry.id)?.expiresAt).toBe(
    '2026-12-23T09:00:00.000Z'
  )
})
