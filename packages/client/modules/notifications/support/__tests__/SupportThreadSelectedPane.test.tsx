import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, Suspense} from 'react'
import {loadQuery} from 'react-relay'
import type {Environment, GraphQLResponse} from 'relay-runtime'
import supportThreadPaneQuery, {
  type SupportThreadPaneQuery
} from '../../../../__generated__/SupportThreadPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import renderInEnvironment from '../../../../mutations/__tests__/renderInEnvironment'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import SupportThreadSelectedPane from '../SupportThreadSelectedPane'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../SupportThreadPane', () => ({
  __esModule: true,
  default: ({viewerId}: {viewerId: string}) => <h2 data-support-thread-pane={viewerId} />
}))

const viewerId = 'user-jordan'
const openThread = {
  id: 'supportThread:open',
  status: 'open',
  subject: 'Billing question',
  unreadCount: 0,
  resolvedAt: null,
  resolvedBy: null,
  isStaffOnline: false,
  organization: {id: 'org-acme', name: 'Acme'},
  members: [],
  typingAuthors: [],
  messages: []
}

let environment: Environment
let answer: (response: GraphQLResponse) => void
let unmountPane: (() => Promise<void>) | null
let consoleError: jest.SpyInstance

const renderPane = async (threadId: string) => {
  const queryRef = loadQuery<SupportThreadPaneQuery>(environment, supportThreadPaneQuery, {
    threadId
  })
  unmountPane = await renderInEnvironment(
    environment,
    <Suspense fallback={null}>
      <SupportThreadSelectedPane queryRef={queryRef} />
    </Suspense>
  )
}

const shownPaneViewerId = () =>
  document.querySelector('[data-support-thread-pane]')?.getAttribute('data-support-thread-pane') ??
  null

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

test('shows the loaded conversation to the viewer', async () => {
  await renderPane('supportThread:open')
  await act(async () =>
    answer({
      data: {
        viewer: {
          id: viewerId,
          highestTier: 'starter',
          picture: 'https://parabol.test/jo.png',
          supportThread: openThread
        }
      }
    })
  )
  expect(shownPaneViewerId()).toBe(viewerId)
})

test('a stale id shows That conversation was not found.', async () => {
  await renderPane('supportThread:fromAnOldLink')
  await act(async () =>
    answer({
      data: {
        viewer: {
          id: viewerId,
          highestTier: 'starter',
          picture: 'https://parabol.test/jo.png',
          supportThread: null
        }
      }
    })
  )
  expect(shownPaneViewerId()).toBeNull()
  expect(document.body.textContent).toBe('That conversation was not found.')
})
