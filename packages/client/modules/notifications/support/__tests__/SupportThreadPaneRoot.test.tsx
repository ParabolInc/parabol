import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import type {Environment, GraphQLResponse, Variables} from 'relay-runtime'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import renderInEnvironment from '../../../../mutations/__tests__/renderInEnvironment'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import SupportThreadPaneRoot from '../SupportThreadPaneRoot'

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
let sentVariables: Variables[]
let unmountRoot: (() => Promise<void>) | null
let consoleError: jest.SpyInstance

const renderRoot = async (supportThreadId: string) => {
  unmountRoot = await renderInEnvironment(
    environment,
    <SupportThreadPaneRoot supportThreadId={supportThreadId} />
  )
}

const shownPaneViewerId = () =>
  document.querySelector('[data-support-thread-pane]')?.getAttribute('data-support-thread-pane') ??
  null

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers()
  const handAnswered = createHandAnsweredEnvironment({})
  environment = Object.assign(handAnswered.environment, {retries: new Set<() => void>()})
  answer = handAnswered.answer
  sentVariables = handAnswered.sentVariables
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

test('loads the conversation the URL names and shows it to the viewer', async () => {
  await renderRoot('supportThread:open')
  expect(sentVariables).toEqual([{threadId: 'supportThread:open'}])
  await act(async () => answer({data: {viewer: {id: viewerId, supportThread: openThread}}}))
  expect(shownPaneViewerId()).toBe(viewerId)
})

test('a stale id shows That conversation was not found.', async () => {
  await renderRoot('supportThread:fromAnOldLink')
  await act(async () => answer({data: {viewer: {id: viewerId, supportThread: null}}}))
  expect(shownPaneViewerId()).toBeNull()
  expect(document.body.textContent).toBe('That conversation was not found.')
})
