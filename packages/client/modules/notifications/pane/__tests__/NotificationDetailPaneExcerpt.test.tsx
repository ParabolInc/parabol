import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, Suspense} from 'react'
import {loadQuery, RelayEnvironmentProvider} from 'react-relay'
import type {PayloadError} from 'relay-runtime'
import notificationDetailPaneQuery, {
  type NotificationDetailPaneQuery
} from '../../../../__generated__/NotificationDetailPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import sleep from '../../../../utils/sleep'
import NotificationDetailPane from '../NotificationDetailPane'
import setUpPaneInRouter from './setUpPaneInRouter'

const mockExcerpt = {isLoading: false, failure: null as Error | null}
const mockMentionBlocks = {failure: null as Error | null}
const mockRenderExcerpt = jest.fn()
const mockReportClientError = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (template: TemplateStringsArray) => {
    const [, artifactName] =
      template.join('').match(/(?:query|fragment|mutation|subscription)\s+(\w+)/) ?? []
    return jest.requireActual(`../../../../__generated__/${artifactName}.graphql`).default
  }
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../useRequestPageAccessFromNotification', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../PagePreviewExcerpt', () => ({
  __esModule: true,
  default: ({markdown}: {markdown: string}) => {
    mockRenderExcerpt(markdown)
    if (mockExcerpt.isLoading) throw new Promise(() => {})
    if (mockExcerpt.failure) throw mockExcerpt.failure
    return jest.requireActual('react').createElement('div', {'data-markdown': markdown})
  }
}))
jest.mock('../PageMentionExcerptBlocks', () => ({
  __esModule: true,
  default: ({markdown}: {markdown: string}) => {
    if (mockMentionBlocks.failure) throw mockMentionBlocks.failure
    return jest.requireActual('react').createElement('div', {'data-mention-markdown': markdown})
  }
}))
jest.mock('../../../../utils/reportClientError', () => ({
  ...jest.requireActual('../../../../utils/reportClientError'),
  __esModule: true,
  default: (...args: unknown[]) => mockReportClientError(...args)
}))

const frozenNow = new Date('2026-12-08T12:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance

beforeEach(() => {
  mockExcerpt.isLoading = false
  mockExcerpt.failure = null
  mockMentionBlocks.failure = null
  mockRenderExcerpt.mockClear()
  mockReportClientError.mockClear()
  consoleError = jest.spyOn(console, 'error')
})

afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  consoleError.mockRestore()
})

const viewerAccess = {viewer: 'viewer', public: null}
const noAccess = {viewer: null, public: null}
const excerptSpace = '.mt-2.h-\\[22px\\]'
const pageContent = '# Roadmap\n\nGoals for Q4: ship it.'

const makePage = (access: object, fields: object = {}) => ({
  id: 'page:7',
  title: 'Roadmap',
  isSyncedBlock: false,
  updatedAt: '2026-12-08T10:00:00',
  isDatabase: false,
  team: {id: 'team1', name: 'Alpha'},
  ancestors: [],
  access,
  ...fields
})

const makeResponse = (notification: object, errors?: PayloadError[]) => ({
  data: {
    viewer: {
      id: 'user1',
      picture: null,
      preferredName: 'Jordan',
      organizations: [],
      notification: {
        id: 'notification1',
        status: 'UNREAD',
        createdAt: '2026-12-08T10:00:00',
        ...notification
      }
    }
  },
  errors
})

const accessGrantedResponse = (page: object, errors?: PayloadError[]) =>
  makeResponse(
    {
      __typename: 'NotifyPageAccessGranted',
      type: 'PAGE_ACCESS_GRANTED',
      ownerName: 'Ana Lopez',
      ownerPicture: null,
      role: 'commenter',
      page
    },
    errors
  )

const mentionedResponse = (
  excerpt: string | null,
  access: object = viewerAccess,
  errors?: PayloadError[]
) =>
  makeResponse(
    {
      __typename: 'NotifyPageMentioned',
      type: 'PAGE_MENTIONED',
      mentionAuthor: {id: 'user2', preferredName: 'Ana Lopez', picture: null},
      excerpt,
      page: makePage(access)
    },
    errors
  )

const fieldError = (
  path: string[],
  code: NonNullable<PayloadError['extensions']>['code']
): PayloadError => ({
  name: 'GraphQLError',
  message: 'Nope',
  path,
  extensions: {code}
})

const renderPaneAnswered = async (response: ReturnType<typeof makeResponse>) => {
  const {environment, sentVariables, answer} = createHandAnsweredEnvironment({})
  const queryRef = loadQuery<NotificationDetailPaneQuery>(
    environment,
    notificationDetailPaneQuery,
    {
      notificationId: 'notification1'
    }
  )
  await renderPaneInRouter(
    <RelayEnvironmentProvider environment={environment}>
      <Suspense fallback={null}>
        <NotificationDetailPane queryRef={queryRef} burst={null} />
      </Suspense>
    </RelayEnvironmentProvider>
  )
  expect(container.innerHTML).toBe('')
  await act(async () => {
    answer(response)
    await sleep(10)
  })
  return sentVariables
}

const excerpt = () => container.querySelector('[data-markdown]')
const mentionExcerpt = () => container.querySelector('[data-mention-markdown]')

test('the excerpt comes with the pane’s own query: one request fills the whole pane', async () => {
  const sentVariables = await renderPaneAnswered(
    accessGrantedResponse(makePage(viewerAccess, {content: pageContent}))
  )
  expect(sentVariables).toEqual([{notificationId: 'notification1'}])
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez invited you to comment on the page Roadmap'
  )
  expect(container.querySelector('section')!.contains(excerpt())).toBe(true)
  expect(excerpt()!.getAttribute('data-markdown')).toBe(pageContent)
})

test('a mention’s excerpt comes with the pane’s own query too', async () => {
  const sentVariables = await renderPaneAnswered(
    mentionedResponse('The platform lands in Now.\n\nTimeline retros: go.')
  )
  expect(sentVariables).toEqual([{notificationId: 'notification1'}])
  expect(container.querySelector('h2')!.textContent).toBe('Ana Lopez mentioned you in Roadmap')
  expect(mentionExcerpt()!.getAttribute('data-mention-markdown')).toBe(
    'The platform lands in Now.\n\nTimeline retros: go.'
  )
})

test('a Page the viewer can’t read still shows the pane and its lock, and no excerpt', async () => {
  await renderPaneAnswered(
    accessGrantedResponse(makePage(noAccess, {content: null}), [
      fieldError(['viewer', 'notification', 'page', 'content'], 'FORBIDDEN')
    ])
  )
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez invited you to comment on the page Roadmap'
  )
  expect(container.querySelector('section')!.textContent).toBe(
    'The pageRoadmap · You no longer have access to this Page'
  )
  expect(container.querySelector("section svg[aria-hidden='true']")).not.toBeNull()
  expect(excerpt()).toBeNull()
  expect(mockRenderExcerpt).not.toHaveBeenCalled()
})

test('a mention whose excerpt fails still shows the pane, without the excerpt', async () => {
  await renderPaneAnswered(
    mentionedResponse(null, viewerAccess, [
      fieldError(['viewer', 'notification', 'excerpt'], 'TOO_MANY_REQUESTS')
    ])
  )
  expect(container.querySelector('h2')!.textContent).toBe('Ana Lopez mentioned you in Roadmap')
  const mentionSection = container.querySelector('section')!
  expect(mentionSection.textContent).toContain('Alpha / Roadmap')
  expect(mentionSection.textContent).toContain('Open page')
  expect(mentionExcerpt()).toBeNull()
  expect(mentionSection.textContent).not.toContain('The mention was removed')
})

test('a mention the Page no longer holds says so', async () => {
  await renderPaneAnswered(mentionedResponse(null))
  expect(container.querySelector('section')!.textContent).toContain(
    'The mention was removed from this Page.'
  )
  expect(mentionExcerpt()).toBeNull()
})

test('a mention the viewer can’t open yet shows the lock and no excerpt', async () => {
  await renderPaneAnswered(
    mentionedResponse(null, noAccess, [
      fieldError(['viewer', 'notification', 'excerpt'], 'FORBIDDEN')
    ])
  )
  expect(container.querySelector('section')!.textContent).toBe(
    'The pageRoadmap · Request access to read what Ana Lopez wrote.'
  )
  expect(mentionExcerpt()).toBeNull()
})

test('holds one line of the excerpt’s space while its code loads', async () => {
  mockExcerpt.isLoading = true
  await renderPaneAnswered(accessGrantedResponse(makePage(viewerAccess, {content: pageContent})))
  expect(container.querySelector(excerptSpace)).not.toBeNull()
  expect(excerpt()).toBeNull()
})

test.each([
  {caseName: 'only a title', content: '# Roadmap'},
  {caseName: 'a title and an empty line', content: '# Roadmap\n\n'},
  {caseName: 'no title and no body', content: '\n\n'},
  {caseName: 'no content', content: null}
])('draws no space and loads no excerpt for a Page with $caseName', async ({content}) => {
  mockExcerpt.isLoading = true
  await renderPaneAnswered(accessGrantedResponse(makePage(viewerAccess, {content})))
  expect(container.querySelector('h2')).not.toBeNull()
  expect(container.querySelector(excerptSpace)).toBeNull()
  expect(mockRenderExcerpt).not.toHaveBeenCalled()
})

const expectOnlyReactLoggedTheCaughtFailure = (failure: Error) => {
  expect(consoleError).toHaveBeenCalled()
  for (const [, loggedError] of consoleError.mock.calls) expect(loggedError).toBe(failure)
  consoleError.mockClear()
}

test('an excerpt that fails to render leaves the header and the card, and no excerpt', async () => {
  const failure = new Error('Failed to fetch dynamically imported module')
  mockExcerpt.failure = failure
  consoleError.mockImplementation(() => {})
  await renderPaneAnswered(accessGrantedResponse(makePage(viewerAccess, {content: pageContent})))
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez invited you to comment on the page Roadmap'
  )
  const pageSection = container.querySelector('section')!
  expect(pageSection.textContent).toContain('Alpha / Roadmap')
  expect(pageSection.textContent).toContain('Open page')
  expect(excerpt()).toBeNull()
  expect(container.querySelector(excerptSpace)).toBeNull()
  expect(mockReportClientError).toHaveBeenCalledWith(failure, expect.anything())
  expectOnlyReactLoggedTheCaughtFailure(failure)
})

test('a mention excerpt that fails to render leaves the header and the card, and no excerpt', async () => {
  const failure = new Error('Failed to fetch dynamically imported module')
  mockMentionBlocks.failure = failure
  consoleError.mockImplementation(() => {})
  await renderPaneAnswered(mentionedResponse('The platform lands in Now.'))
  expect(container.querySelector('h2')!.textContent).toBe('Ana Lopez mentioned you in Roadmap')
  const mentionSection = container.querySelector('section')!
  expect(mentionSection.textContent).toContain('Alpha / Roadmap')
  expect(mentionSection.textContent).toContain('Open page')
  expect(mentionExcerpt()).toBeNull()
  expect(mockReportClientError).toHaveBeenCalledWith(failure, expect.anything())
  expectOnlyReactLoggedTheCaughtFailure(failure)
})
