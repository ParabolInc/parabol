import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, createElement, Suspense} from 'react'
import {loadQuery, RelayEnvironmentProvider} from 'react-relay'
import type {PayloadError} from 'relay-runtime'
import pastMeetingPaneQuery, {
  type PastMeetingPaneQuery
} from '../../../../__generated__/PastMeetingPaneQuery.graphql'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import sleep from '../../../../utils/sleep'
import setUpPaneInRouter from '../../pane/__tests__/setUpPaneInRouter'
import PastMeetingPane from '../PastMeetingPane'

const mockExcerptFailure = {error: null as Error | null}
const mockReportClientError = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (template: TemplateStringsArray) => {
    const [, artifactName] =
      template.join('').match(/(?:query|fragment|mutation|subscription)\s+(\w+)/) ?? []
    return jest.requireActual(`../../../../__generated__/${artifactName}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))
jest.mock('../../../../mutations/useArchiveTimelineEventMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../../components/TeamHealthMeetingRecap', () => ({
  __esModule: true,
  default: () => createElement('span')
}))
jest.mock('../../pane/PagePreviewExcerpt', () => ({
  __esModule: true,
  default: (props: {markdown: string}) => {
    if (mockExcerptFailure.error) throw mockExcerptFailure.error
    return createElement(jest.requireActual('../../pane/PagePreviewExcerpt').default, props)
  }
}))
jest.mock('../../../../utils/reportClientError', () => ({
  ...jest.requireActual('../../../../utils/reportClientError'),
  __esModule: true,
  default: (...args: unknown[]) => mockReportClientError(...args)
}))

const frozenNow = new Date('2026-12-07T09:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance

beforeAll(async () => {
  await import('../../pane/PagePreviewExcerpt')
})

beforeEach(() => {
  mockExcerptFailure.error = null
  mockReportClientError.mockClear()
  consoleError = jest.spyOn(console, 'error')
})

afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  consoleError.mockRestore()
})

const summaryTitle = 'Sprint 41 Retro summary'
const summaryContent = `# ${summaryTitle}\n\n- Ship the registry\n- Fix onboarding\n- Plan Q1`
const contentPath = ['viewer', 'timelineEvent', 'meeting', 'summaryPage', 'content']

const makeSummaryPage = (fields: object = {}) => ({
  id: 'page:7',
  title: summaryTitle,
  createdAt: '2026-11-19T16:00:00',
  updatedAt: '2026-11-20T10:00:00',
  isDatabase: false,
  isSyncedBlock: false,
  team: {id: 'team1', name: 'C Team'},
  ancestors: [],
  access: {viewer: 'owner', public: null},
  ...fields
})

const makeResponse = (summaryPage: object, errors?: PayloadError[]) => ({
  data: {
    viewer: {
      id: 'user1',
      timelineEvent: {
        __typename: 'TimelineEventTeamHealthComplete',
        __isTimelineEvent: 'TimelineEventTeamHealthComplete',
        id: 'e1',
        createdAt: '2026-11-19T15:31:00',
        isActive: true,
        eventTeam: {id: 'team1', name: 'C Team', isArchived: false},
        organization: {
          id: 'org1',
          name: 'Acme',
          isPaid: true,
          unpaidMessageHTML: null,
          viewerOrganizationUser: {id: 'orgUser1'}
        },
        meeting: {
          __isNewMeeting: 'TeamHealthMeeting',
          id: 'm1',
          name: 'Sprint 41 Retro',
          meetingType: 'teamHealth',
          endedAt: '2026-11-19T15:30:00',
          locked: false,
          summaryPageId: 'page:7',
          meetingMembers: ['u1', 'u2'].map((id) => ({__typename: 'MeetingMember', id})),
          summaryPage
        }
      }
    }
  },
  errors
})

const fieldError = (code: NonNullable<PayloadError['extensions']>['code']): PayloadError => ({
  name: 'GraphQLError',
  message: 'Nope',
  path: contentPath,
  extensions: {code}
})

const renderPaneAnswered = async (response: ReturnType<typeof makeResponse>) => {
  const {environment, sentVariables, answer} = createHandAnsweredEnvironment({})
  const queryRef = loadQuery<PastMeetingPaneQuery>(environment, pastMeetingPaneQuery, {
    timelineEventId: 'e1'
  })
  await renderPaneInRouter(
    <RelayEnvironmentProvider environment={environment}>
      <Suspense fallback={null}>
        <PastMeetingPane queryRef={queryRef} />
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

const summarySection = () =>
  Array.from(container.querySelectorAll('section')).find(
    (section) => section.querySelector('h3')!.textContent === 'Summary'
  )!
const cardBody = () => container.querySelector('h4')!.parentElement!
const cardFooter = () => cardBody().nextElementSibling!
const excerptBullets = () =>
  Array.from(cardBody().querySelectorAll('li'), ({textContent}) => textContent)

test('the summary and its excerpt come with the meeting in one request', async () => {
  const sentVariables = await renderPaneAnswered(
    makeResponse(makeSummaryPage({content: summaryContent}))
  )
  expect(sentVariables).toEqual([{timelineEventId: 'e1'}])
  expect(container.querySelector('h2')!.textContent).toBe('Sprint 41 Retro with C Team')
  const [title, excerpt] = Array.from(cardBody().children)
  expect(title!.textContent).toBe(summaryTitle)
  expect(excerpt!.tagName).toBe('DIV')
  expect(excerptBullets()).toEqual(['Ship the registry', 'Fix onboarding', 'Plan Q1'])
})

test('the summary card still reads "Created <date>"', async () => {
  await renderPaneAnswered(makeResponse(makeSummaryPage({content: summaryContent})))
  expect(summarySection().querySelector('h3')!.textContent).toBe('Summary')
  expect(cardFooter().textContent).toBe('Created Nov 19 · Open page')
})

test('a summary Page with no createdAt reads Edited, not Created', async () => {
  await renderPaneAnswered(
    makeResponse(makeSummaryPage({createdAt: null, content: summaryContent}))
  )
  expect(cardFooter().textContent).toMatch(/^Edited .* · Open page$/)
})

test.each([
  {caseName: 'a title alone', content: `# ${summaryTitle}`},
  {caseName: 'a title and an empty line', content: `# ${summaryTitle}\n\n`},
  {caseName: 'no content', content: null}
])('a summary with $caseName shows nothing under the title', async ({content}) => {
  await renderPaneAnswered(makeResponse(makeSummaryPage({content})))
  expect(cardBody().childElementCount).toBe(1)
  expect(cardFooter().textContent).toBe('Created Nov 19 · Open page')
})

test.each([
  {caseName: 'is rate-limited', code: 'TOO_MANY_REQUESTS'},
  {caseName: 'is refused', code: 'FORBIDDEN'}
] as const)(
  'a summary whose content $caseName keeps the card and drops the excerpt',
  async ({code}) => {
    const sentVariables = await renderPaneAnswered(
      makeResponse(makeSummaryPage({content: null}), [fieldError(code)])
    )
    expect(sentVariables).toEqual([{timelineEventId: 'e1'}])
    expect(container.querySelector('h2')!.textContent).toBe('Sprint 41 Retro with C Team')
    expect(summarySection().querySelector('h3')!.textContent).toBe('Summary')
    expect(cardBody().childElementCount).toBe(1)
    expect(cardBody().firstElementChild!.textContent).toBe(summaryTitle)
    expect(cardFooter().textContent).toBe('Created Nov 19 · Open page')
  }
)

test('a summary Page the viewer can’t open keeps the header and the lock, and no excerpt', async () => {
  await renderPaneAnswered(
    makeResponse(makeSummaryPage({access: {viewer: null, public: null}, content: null}), [
      fieldError('FORBIDDEN')
    ])
  )
  expect(container.querySelector('h2')!.textContent).toBe('Sprint 41 Retro with C Team')
  expect(summarySection().textContent).toBe(
    `Summary${summaryTitle} · You no longer have access to this Page`
  )
  expect(summarySection().querySelector("svg[aria-hidden='true']")).not.toBeNull()
})

test('an excerpt that fails to render keeps the header and the card, and no excerpt', async () => {
  const failure = new Error('Failed to fetch dynamically imported module')
  mockExcerptFailure.error = failure
  consoleError.mockImplementation(() => {})
  await renderPaneAnswered(makeResponse(makeSummaryPage({content: summaryContent})))
  expect(container.querySelector('h2')!.textContent).toBe('Sprint 41 Retro with C Team')
  expect(cardBody().childElementCount).toBe(1)
  expect(cardFooter().textContent).toBe('Created Nov 19 · Open page')
  expect(mockReportClientError).toHaveBeenCalledWith(failure, expect.anything())
  expect(consoleError).toHaveBeenCalled()
  for (const [, loggedError] of consoleError.mock.calls) expect(loggedError).toBe(failure)
  consoleError.mockClear()
})
