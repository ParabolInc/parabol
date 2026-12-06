import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, useState} from 'react'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import type {RequestToJoinOrgPane_notification$key} from '../../../../__generated__/RequestToJoinOrgPane_notification.graphql'
import {MIN} from '../../../../utils/date/relativeDate'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import RequestToJoinOrgPane from '../RequestToJoinOrgPane'
import setUpPaneInRouter from './setUpPaneInRouter'

const mockSetNotificationStatus = jest.fn()
const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: ([documentText]: TemplateStringsArray) =>
    documentText!.includes('mutation useAcceptRequestToJoinDomainMutation')
      ? jest.requireActual('../../../../__generated__/useAcceptRequestToJoinDomainMutation.graphql')
          .default
      : {}
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./setUpPaneInRouter')
    .contentPickerRendering('../../content/RequestToJoinOrgContent')
)
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))
jest.mock('../NotificationNotNowButton', () => ({
  __esModule: true,
  default: ({notificationId}: {notificationId: string}) =>
    jest
      .requireActual('react')
      .createElement('button', {type: 'button', 'data-not-now': notificationId}, 'Not now')
}))

const frozenNow = new Date('2026-12-05T16:00:00').getTime()
const {container, renderPaneInRouter, resolvedLine, sectionLabels, headerMeta} =
  setUpPaneInRouter(frozenNow)

let environment: Environment
let consoleError: jest.SpyInstance
let sentAcceptVariables: Variables[]
let answerAccept: (response: GraphQLResponse) => void
let refuseAccept: (error: Error) => void

beforeEach(() => {
  mockSetNotificationStatus.mockReset()
  mockEmit.mockReset()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  sentAcceptVariables = []
  environment = new Environment({
    network: Network.create((_request, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentAcceptVariables.push(variables)
        answerAccept = (response) => {
          sink.next(response)
          sink.complete()
        }
        refuseAccept = (error) => sink.error(error)
      })
    ),
    store: new Store(new RecordSource())
  })
})

afterEach(() => {
  try {
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const longAgo = '2026-01-05T09:00:00'
const beforeTheRequest = '2026-11-20T09:00:00'
const halfAMinuteAgo = '2026-12-05T15:59:30'
const memberOf = (teamId: string, userId: string, createdAt: string) => ({
  id: `${teamId}:${userId}`,
  userId,
  createdAt
})
const cTeam = {
  id: 'team1',
  name: 'C Team',
  teamMembers: [
    memberOf('team1', 'lead1', longAgo),
    memberOf('team1', 'ana1', longAgo),
    memberOf('team1', 'ben1', longAgo)
  ]
}
const platform = {id: 'team2', name: 'Platform', teamMembers: [memberOf('team2', 'lead1', longAgo)]}
const growthKaiWasOn = {
  id: 'team3',
  name: 'Growth',
  teamMembers: [memberOf('team3', 'lead1', longAgo), memberOf('team3', 'kai1', beforeTheRequest)]
}
const withKaiJoined = (team: typeof cTeam) => ({
  ...team,
  teamMembers: [...team.teamMembers, memberOf(team.id, 'kai1', halfAMinuteAgo)]
})

interface RequestFacts {
  domainJoinRequest: {id: string; teams: (typeof cTeam)[]} | null
}

const openRequest: RequestFacts = {
  domainJoinRequest: {id: 'request1', teams: [platform, growthKaiWasOn, cTeam]}
}
const joinedRequest: RequestFacts = {
  domainJoinRequest: {
    id: 'request1',
    teams: [withKaiJoined(platform), growthKaiWasOn, withKaiJoined(cTeam)]
  }
}
const kaiAddedAnswer = {
  acceptRequestToJoinDomain: {
    viewer: {id: 'lead1', domainJoinRequest: null},
    domainJoinRequest: joinedRequest.domainJoinRequest
  }
}
const requestExpired = () =>
  new GraphQLServerError([
    {name: 'GraphQLError', message: 'Request expired', extensions: {code: 'CONFLICT'}}
  ])

const makeNotification = ({domainJoinRequest}: RequestFacts) =>
  ({
    id: 'notification1',
    createdAt: '2026-12-05T10:00:00',
    name: 'Kai Tanaka',
    email: 'kai@acme.co',
    picture: null,
    requestCreatedBy: 'kai1',
    domainJoinRequestId: 'request1',
    domainJoinRequest
  }) as unknown as RequestToJoinOrgPane_notification$key

let showRequest: (request: RequestFacts) => void = () => {}

const RequestPaneLive = ({initial}: {initial: RequestFacts}) => {
  const [request, setRequest] = useState<RequestFacts>(initial)
  showRequest = setRequest
  return <RequestToJoinOrgPane notification={makeNotification(request)} />
}

const renderPane = (initial: RequestFacts) =>
  renderPaneInRouter(
    <RelayEnvironmentProvider environment={environment}>
      <RequestPaneLive initial={initial} />
    </RelayEnvironmentProvider>
  )

const actionButtons = () =>
  Array.from(container.querySelectorAll('button:not([role="checkbox"])'), ({textContent}) =>
    String(textContent)
  )
const addButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Pick a team' || textContent?.startsWith('Add to ')
  )!
const teamOptions = () =>
  Array.from(container.querySelectorAll('section li'), ({textContent}) => textContent)
const teamCheckbox = (teamName: string) => {
  const teamLabel = Array.from(container.querySelectorAll('label')).find(
    (label) => label.firstElementChild!.textContent === teamName
  )!
  return container.querySelector<HTMLButtonElement>(`[id="${teamLabel.htmlFor}"]`)!
}
const pickTeams = async (...teamNames: string[]) => {
  for (const teamName of teamNames) {
    await act(async () => teamCheckbox(teamName).click())
  }
}
const headerBlock = () => container.querySelector('h2')!.parentElement!.parentElement!
const tabStopNames = () =>
  Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ),
    (tabStop) =>
      tabStop.getAttribute('role') === 'checkbox'
        ? `${container.querySelector(`label[for="${tabStop.id}"]`)!.firstElementChild!.textContent} box`
        : tabStop.textContent
  )

test('offers your teams to pick, with their member counts', async () => {
  await renderPane(openRequest)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Kai Tanaka wants to join your organization'
  )
  expect(headerMeta()).toBe('kai@acme.co · 6 hours ago')
  expect(sectionLabels()).toEqual(['Which teams should Kai Tanaka join?'])
  expect(container.querySelector('section ul')!.getAttribute('aria-label')).toBe(
    'Teams to add Kai Tanaka to'
  )
  expect(teamOptions()).toEqual([
    'C Team3 members',
    'GrowthKai Tanaka is already on Growth',
    'Platform1 member'
  ])
  expect(actionButtons()).toEqual(['Pick a team', 'Not now'])
  expect(addButton().getAttribute('aria-disabled')).toBe('true')
  expect(container.querySelector('[data-not-now]')!.getAttribute('data-not-now')).toBe(
    'notification1'
  )
  expect(resolvedLine()).toBeNull()
  await act(async () => addButton().click())
  expect(sentAcceptVariables).toEqual([])
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('a team the requester was already on stays checked and disabled, and says so', async () => {
  await renderPane(openRequest)
  const growthBox = teamCheckbox('Growth')
  expect(growthBox.getAttribute('aria-checked')).toBe('true')
  expect(growthBox.disabled).toBe(true)
  expect(teamOptions()[1]).toBe('GrowthKai Tanaka is already on Growth')
  await act(async () =>
    container.querySelector<HTMLElement>(`label[for="${growthBox.id}"] span`)!.click()
  )
  expect(addButton().textContent).toBe('Pick a team')
})

test('the Add label counts the picked teams', async () => {
  await renderPane(openRequest)
  await pickTeams('C Team', 'Platform')
  expect(addButton().textContent).toBe('Add to 2 teams')
  expect(addButton().getAttribute('aria-disabled')).toBe('false')
  await pickTeams('C Team')
  expect(addButton().textContent).toBe('Add to 1 team')
  expect(teamCheckbox('C Team').getAttribute('aria-checked')).toBe('false')
  expect(teamCheckbox('Platform').getAttribute('aria-checked')).toBe('true')
})

test('a picked team the requester turns out to be on already stops counting', async () => {
  await renderPane(openRequest)
  await pickTeams('C Team', 'Platform')
  const cTeamKaiWasOn = {
    ...cTeam,
    teamMembers: [...cTeam.teamMembers, memberOf('team1', 'kai1', beforeTheRequest)]
  }
  await act(async () =>
    showRequest({domainJoinRequest: {id: 'request1', teams: [cTeamKaiWasOn, platform]}})
  )
  expect(teamCheckbox('C Team').disabled).toBe(true)
  expect(addButton().textContent).toBe('Add to 1 team')
  await act(async () => addButton().click())
  expect(sentAcceptVariables).toEqual([{requestId: 'request1', teamIds: ['team2']}])
})

test('Tab reaches Add, then Not now, then the boxes a lead can pick, in list order', async () => {
  await renderPane(openRequest)
  expect(tabStopNames()).toEqual(['Pick a team', 'Not now', 'C Team box', 'Platform box'])
})

test('resolves once the requester joins a team after the request', async () => {
  await renderPane(openRequest)
  await act(async () => showRequest(joinedRequest))
  expect(resolvedLine()!.textContent).toBe('Kai Tanaka joined C Team and Platform')
  expect(sectionLabels()).toEqual(['Teams you added Kai Tanaka to'])
  expect(teamOptions()).toEqual(['C TeamJoined just now', 'PlatformJoined just now'])
  expect(container.querySelectorAll('button')).toHaveLength(0)
  expect(container.querySelector('[aria-label="Teams to add Kai Tanaka to"]')).toBeNull()
  expect(headerBlock().nextElementSibling!.tagName).toBe('SECTION')
})

test('the joined times move on with the minute tick', async () => {
  const setIntervalSpy = jest.spyOn(window, 'setInterval')
  try {
    await renderPane(joinedRequest)
    const minuteTicks = setIntervalSpy.mock.calls
      .filter(([, delay]) => delay === MIN)
      .map(([tick]) => tick)
    jest.mocked(Date.now).mockReturnValue(frozenNow + 2 * MIN)
    await act(async () => {
      for (const tick of minuteTicks) if (typeof tick === 'function') tick()
    })
    expect(teamOptions()).toEqual(['C TeamJoined 2 minutes ago', 'PlatformJoined 2 minutes ago'])
  } finally {
    setIntervalSpy.mockRestore()
    jest.mocked(Date.now).mockReturnValue(frozenNow)
  }
})

test('moves focus to the resolved line after Add', async () => {
  await renderPane(openRequest)
  await pickTeams('C Team', 'Platform')
  act(() => addButton().focus())
  await act(async () => addButton().click())
  expect(sentAcceptVariables).toEqual([{requestId: 'request1', teamIds: ['team1', 'team2']}])
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  await act(async () => answerAccept({data: kaiAddedAnswer}))
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', status: 'CLICKED'}
  })
  await act(async () => showRequest(joinedRequest))
  expect(document.activeElement?.getAttribute('role')).toBe('status')
  expect(document.activeElement).toBe(resolvedLine())
  expect(mockEmit).not.toHaveBeenCalled()
})

test('keeps focus and the picks when Add is refused', async () => {
  await renderPane(openRequest)
  await pickTeams('C Team', 'Platform')
  act(() => addButton().focus())
  await act(async () => addButton().click())
  expect(addButton().getAttribute('aria-disabled')).toBe('true')
  await act(async () => refuseAccept(requestExpired()))
  expect(addButton().getAttribute('aria-disabled')).toBe('false')
  expect(document.activeElement).toBe(addButton())
  expect(addButton().textContent).toBe('Add to 2 teams')
  expect(teamCheckbox('C Team').getAttribute('aria-checked')).toBe('true')
  expect(teamCheckbox('Platform').getAttribute('aria-checked')).toBe('true')
  expect(resolvedLine()).toBeNull()
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'acceptRequestToJoinDomainError',
    message: 'Request expired',
    autoDismiss: 5
  })
})

test('an expired or deleted request offers nothing', async () => {
  await renderPane({domainJoinRequest: null})
  const missingNote = Array.from(container.querySelectorAll('p')).find(
    ({textContent}) => textContent === 'Request expired or deleted'
  )!
  expect(missingNote.className.split(' ')).toContain('mt-6')
  expect(missingNote.querySelector('svg')).not.toBeNull()
  expect(container.querySelectorAll('button')).toHaveLength(0)
  expect(container.querySelector('ul')).toBeNull()
  expect(resolvedLine()).toBeNull()
  expect(container.textContent).toBe(
    [
      'Kai Tanaka wants to join your organization',
      'kai@acme.co · 6 hours ago',
      'Request expired or deleted'
    ].join('')
  )
})

test('a lead who leads none of the teams sees no buttons', async () => {
  await renderPane({domainJoinRequest: {id: 'request1', teams: []}})
  expect(container.querySelectorAll('button')).toHaveLength(0)
  expect(container.querySelector('section')).toBeNull()
  expect(resolvedLine()).toBeNull()
  expect(container.textContent).toBe(
    ['Kai Tanaka wants to join your organization', 'kai@acme.co · 6 hours ago'].join('')
  )
})
