import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationPagePreviewSection_page$key} from '../../../../__generated__/NotificationPagePreviewSection_page.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import reportClientError from '../../../../utils/reportClientError'
import sleep from '../../../../utils/sleep'
import PastMeetingSummarySection from '../PastMeetingSummarySection'

const mockExcerptQuery = {read: (): object => ({})}
const mockUseQueryLoaderNow = jest.fn()
let mockQueryRef: object | null

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef,
  usePreloadedQuery: () => mockExcerptQuery.read()
}))
jest.mock('../../../../hooks/useQueryLoaderNow', () => ({
  __esModule: true,
  default: (...args: unknown[]) => {
    mockUseQueryLoaderNow(...args)
    return mockQueryRef
  }
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../../utils/errorFilters', () => ({
  isIgnoredError: () => false,
  isNotSignedInError: () => false
}))
jest.mock('../../../../utils/reportClientError', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../../components/ErrorComponent/ErrorComponent', () => ({
  __esModule: true,
  default: () => null
}))

const frozenNow = new Date('2026-12-07T09:00:00').getTime()

const summaryPage = {
  id: 'page:7',
  title: 'Sprint 41 Retro summary',
  createdAt: '2026-11-19T16:00:00',
  updatedAt: '2026-11-20T10:00:00',
  isDatabase: false,
  isSyncedBlock: false,
  team: {name: 'C Team'},
  ancestors: [],
  access: {viewer: 'owner', public: null}
}

const excerptQueryWith = (content: string | null) => ({
  viewer: {timelineEvent: {meeting: {summaryPage: {content}}}}
})

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(async () => {
  Object.assign(globalThis, {self: happyWindow})
  jest.spyOn(Date, 'now').mockReturnValue(frozenNow)
  await import('../../pane/PagePreviewExcerpt')
})

afterAll(async () => {
  jest.restoreAllMocks()
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  mockQueryRef = {}
  mockUseQueryLoaderNow.mockClear()
  jest.mocked(reportClientError).mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    destroyTestRouters()
    document.body.replaceChildren()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderSummarySection = async () => {
  const router = createTestRouter({
    routes: {
      '/notifications/history': (
        <PastMeetingSummarySection
          summaryPage={summaryPage as unknown as NotificationPagePreviewSection_page$key}
          createdAt={summaryPage.createdAt}
          timelineEventId='e1'
        />
      )
    },
    initialEntry: '/notifications/history'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const cardBody = () => container.querySelector('h4')!.parentElement!
const cardFooter = () => cardBody().nextElementSibling!

test('a summary with a title and three bullets shows the three bullets under the title', async () => {
  mockExcerptQuery.read = () =>
    excerptQueryWith(
      '# Sprint 41 Retro summary\n\n- Ship the registry\n- Fix onboarding\n- Plan Q1'
    )
  await renderSummarySection()
  const [title, excerpt] = Array.from(cardBody().children)
  expect(title!.textContent).toBe('Sprint 41 Retro summary')
  expect(excerpt!.tagName).toBe('DIV')
  expect(Array.from(excerpt!.querySelectorAll('li'), ({textContent}) => textContent)).toEqual([
    'Ship the registry',
    'Fix onboarding',
    'Plan Q1'
  ])
})

test.each([
  {caseName: 'a title alone', content: '# Sprint 41 Retro summary'},
  {caseName: 'a title and an empty line', content: '# Sprint 41 Retro summary\n\n'},
  {caseName: 'no content', content: null}
])('a summary with $caseName shows nothing under the title', async ({content}) => {
  mockExcerptQuery.read = () => excerptQueryWith(content)
  await renderSummarySection()
  expect(cardBody().childElementCount).toBe(1)
  expect(cardFooter().textContent).toBe('Created Nov 19 · Open page')
})

test('a rate-limited load shows nothing, and the rest of the summary renders', async () => {
  const rateLimitError = new Error('429 Too Many Requests')
  mockExcerptQuery.read = () => {
    throw rateLimitError
  }
  await renderSummarySection()
  expect(container.querySelector('h3')!.textContent).toBe('Summary')
  expect(cardBody().childElementCount).toBe(1)
  expect(cardBody().firstElementChild!.textContent).toBe('Sprint 41 Retro summary')
  expect(cardFooter().textContent).toBe('Created Nov 19 · Open page')
  expect(reportClientError).toHaveBeenCalledWith(rateLimitError, expect.anything())
  consoleError.mockClear()
})

test('loads the excerpt by the event id from the store and the network', async () => {
  mockExcerptQuery.read = () => excerptQueryWith('# Sprint 41 Retro summary')
  await renderSummarySection()
  const [, variables, fetchPolicy] = mockUseQueryLoaderNow.mock.calls[0]!
  expect(variables).toEqual({timelineEventId: 'e1'})
  expect(fetchPolicy).toBe('store-and-network')
})

test('shows nothing under the title until the query starts', async () => {
  mockQueryRef = null
  await renderSummarySection()
  expect(cardBody().childElementCount).toBe(1)
})
