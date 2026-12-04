import {EventEmitter} from 'events'
import {Window} from 'happy-dom'
import type {ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {
  type PreloadedQuery,
  RelayEnvironmentProvider,
  useFragment,
  usePreloadedQuery
} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store
} from 'relay-runtime'
import dashboardQuery, {type DashboardQuery} from '../../__generated__/DashboardQuery.graphql'
import meetingsDashRouteQuery, {
  type MeetingsDashRouteQuery
} from '../../__generated__/MeetingsDashRouteQuery.graphql'
import myDashboardTimelineQuery, {
  type MyDashboardTimelineQuery
} from '../../__generated__/MyDashboardTimelineQuery.graphql'
import teamContainerQuery, {
  type TeamContainerQuery
} from '../../__generated__/TeamContainerQuery.graphql'
import teamDashHeaderFragment, {
  type TeamDashHeader_team$key
} from '../../__generated__/TeamDashHeader_team.graphql'
import teamDashMainQuery, {
  type TeamDashMainQuery
} from '../../__generated__/TeamDashMainQuery.graphql'
import teamTasksHeaderContainerFragment, {
  type TeamTasksHeaderContainer_team$key
} from '../../__generated__/TeamTasksHeaderContainer_team.graphql'
import type Atmosphere from '../../Atmosphere'
import DashboardAvatars from '../../components/DashboardAvatars/DashboardAvatars'
import ErrorBoundary from '../../components/ErrorBoundary'
import MeetingsDash from '../../components/MeetingsDash'
import TeamSubscription from '../../subscriptions/TeamSubscription'
import handlerProvider from '../../utils/relay/handlerProvider'
import {createQueryRefs} from '../queryRefs'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../components/DashboardAvatars/DashboardAvatar', () => ({
  __esModule: true,
  default: () => '@'
}))
jest.mock('../../components/MeetingsDashHeader', () => ({__esModule: true, default: () => null}))
jest.mock('../../components/MeetingsDashEmpty', () => ({
  __esModule: true,
  default: () => 'No meetings'
}))
jest.mock('../../components/MeetingCard', () => ({__esModule: true, default: () => null}))
jest.mock('../../components/ScheduledSeriesCard', () => ({
  __esModule: true,
  default: ({series}: {series: {title: string}}) => `${series.title};`
}))
jest.mock('../../components/MeetingSeriesGroupCard', () => ({
  __esModule: true,
  default: () => null
}))
jest.mock('../../components/DemoMeetingCard', () => ({__esModule: true, default: () => null}))
jest.mock('../../components/TutorialMeetingCard', () => ({__esModule: true, default: () => null}))
jest.mock('../../components/StartMeetingFAB', () => ({__esModule: true, default: () => null}))
jest.mock('../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../hooks/useCardsPerRow', () => ({__esModule: true, default: () => 3}))
jest.mock('../../hooks/useDocumentTitle', () => ({__esModule: true, default: () => {}}))
jest.mock('../../utils/useQueryParameterParser', () => ({
  useQueryParameterParser: () => ({teamIds: null})
}))
jest.mock('../../utils/reportClientError', () => ({__esModule: true, default: jest.fn()}))

interface ResponseSink {
  next: (response: GraphQLResponse) => void
  complete: () => void
  error: (error: Error) => void
}

const viewerId = 'user1'

// Each request waits until the test answers it, so a test decides which of a page's queries lands first
const createPage = () => {
  const pendingRequests: {name: string; sink: ResponseSink}[] = []
  const subscriptionSinks: ResponseSink[] = []
  const snackMessages: string[] = []
  const eventEmitter = new EventEmitter()
  eventEmitter.on('addSnackbar', ({message}: {message: string}) => snackMessages.push(message))
  const environment = Object.assign(
    new Environment({
      handlerProvider,
      network: Network.create(
        (params) =>
          Observable.create<GraphQLResponse>((sink) => {
            pendingRequests.push({name: params.name, sink})
          }),
        () =>
          Observable.create<GraphQLResponse>((sink) => {
            subscriptionSinks.push(sink)
          })
      ),
      store: new Store(new RecordSource())
    }),
    {
      viewerId,
      eventEmitter,
      registerSubscription: () => 'teamSubscription',
      unregisterSub: () => {}
    }
  )
  const reconnectHandlers = new Set<() => void>()
  const queryRefs = createQueryRefs(environment, reconnectHandlers)
  const takeRequest = (name: string) => {
    const requestIdx = pendingRequests.findIndex((request) => request.name === name)
    return pendingRequests.splice(requestIdx, 1)[0]!
  }
  const answer = (name: string, data: object) => {
    const {sink} = takeRequest(name)
    sink.next({data})
    sink.complete()
  }
  const fail = (name: string) => takeRequest(name).sink.error(new Error('offline'))
  const reconnect = () => reconnectHandlers.forEach((handler) => handler())
  const receiveTeamEvent = (data: object) => {
    TeamSubscription(environment as unknown as Atmosphere, {}, {navigate: async () => {}})
    subscriptionSinks.pop()!.next({data})
  }
  const show = (page: ReactNode) => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <ErrorBoundary fallback={(error) => error.message}>{page}</ErrorBoundary>
      </RelayEnvironmentProvider>
    )
  }
  return {queryRefs, answer, fail, reconnect, receiveTeamEvent, show, snackMessages}
}

const teamId = 'team1'

const teamContainerData = (userIds: string[]) => ({
  viewer: {
    id: viewerId,
    canAccessTeam: true,
    team: {
      id: teamId,
      teamId,
      name: 'Team',
      teamName: 'Team',
      organization: {
        id: 'org1',
        isPaid: false,
        lockedAt: null,
        teams: [{id: teamId, name: 'Team'}]
      },
      teamMembers: userIds.map((userId) => ({id: `${userId}::${teamId}`}))
    }
  }
})

const teamDashMainData = (userIds: string[]) => ({
  viewer: {
    id: viewerId,
    team: {
      id: teamId,
      name: 'Team',
      organization: {id: 'org1', name: 'Org'},
      teamMembers: userIds.map((userId) => ({
        id: `${userId}::${teamId}`,
        userId,
        teamId,
        isSelf: userId === viewerId,
        isLead: false,
        isOrgAdmin: false,
        team: {id: teamId, isOrgAdmin: false, teamLead: null},
        user: {
          id: userId,
          email: `${userId}@parabol.test`,
          preferredName: userId,
          picture: '',
          isConnected: true
        }
      }))
    }
  }
})

const dashboardData = (teamIds: string[]) => ({
  viewer: {
    id: viewerId,
    teams: teamIds.map((id) => ({id, name: id, sortOrder: 0, orgId: 'org1', activeMeetings: []}))
  }
})

const meetingsDashData = (teamIds: string[]) => ({
  viewer: {
    id: viewerId,
    preferredName: 'User',
    organizations: [],
    teams: teamIds.map((id, idx) => ({
      id,
      activeMeetings: [],
      activeMeetingSeries: [
        {
          id: `${id}:standup`,
          title: `${id} standup`,
          teamId: id,
          createdAt: `2026-12-0${idx + 1}T00:00:00.000Z`,
          cancelledAt: null,
          groupId: null,
          ownerUserId: viewerId,
          recurrenceRule: 'RRULE:FREQ=WEEKLY',
          mostRecentMeeting: null,
          groupSeries: []
        }
      ]
    }))
  }
})

const timelineVariables = {first: 10}

// History lists the viewer's teams & their members with fewer fields than the team dashboard
const timelineData = (userIds: string[]) => ({
  viewer: {
    id: viewerId,
    suggestedActions: [],
    teams: [
      {
        id: teamId,
        name: 'Team',
        orgId: 'org1',
        organization: {id: 'org1', name: 'Org'},
        teamMembers: userIds.map((userId) => ({id: `${userId}::${teamId}`, userId}))
      }
    ]
  }
})

// what the server publishes to the team when someone joins it, with the team only when it announces them
const teamMemberAddedPayload = (userId: string, team: {name: string} | null) => ({
  teamSubscription: {
    fieldName: 'AcceptTeamInvitationPayload',
    AcceptTeamInvitationPayload: {
      teamMember: {
        id: `${userId}::${teamId}`,
        isLead: false,
        isNotRemoved: true,
        teamId,
        userId,
        user: {id: userId, picture: '', preferredName: userId, isConnected: false}
      },
      team: team && {id: teamId, sortOrder: 'a0', ...team}
    }
  }
})

const TeamDashAvatars = (props: {queryRef: PreloadedQuery<TeamDashMainQuery>}) => {
  const {viewer} = usePreloadedQuery<TeamDashMainQuery>(teamDashMainQuery, props.queryRef)
  const header = useFragment<TeamTasksHeaderContainer_team$key>(
    teamTasksHeaderContainerFragment,
    viewer.team!
  )
  const team = useFragment<TeamDashHeader_team$key>(teamDashHeaderFragment, header)
  return <DashboardAvatars team={team} />
}

const MeetingsDashPage = (props: {queryRef: PreloadedQuery<MeetingsDashRouteQuery>}) => {
  const {viewer} = usePreloadedQuery<MeetingsDashRouteQuery>(meetingsDashRouteQuery, props.queryRef)
  return <MeetingsDash meetingsDashRef={{current: null}} viewer={viewer} />
}

const happyWindow = new Window({url: 'https://parabol.test/'})
const tick = () => new Promise((resolve) => setTimeout(resolve, 10))
let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {
    __PRODUCTION__: false,
    window: happyWindow,
    document: happyWindow.document,
    self: happyWindow,
    location: happyWindow.location
  })
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers({
    doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'],
    advanceTimers: true
  })
  jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  root.unmount()
  container.remove()
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test('after a reconnect, a teammate who joined meanwhile shows once the team dashboard has their avatar', async () => {
  const {queryRefs, answer, reconnect, show} = createPage()
  const teamLoad = queryRefs.load<TeamContainerQuery>(teamContainerQuery, {teamId})
  const teamDashLoad = queryRefs.load<TeamDashMainQuery>(teamDashMainQuery, {teamId})
  answer('TeamContainerQuery', teamContainerData(['user1', 'user2']))
  answer('TeamDashMainQuery', teamDashMainData(['user1', 'user2']))
  const teamDashRef = await teamDashLoad
  queryRefs.lease(await teamLoad)
  queryRefs.lease(teamDashRef)
  show(<TeamDashAvatars queryRef={teamDashRef} />)
  await tick()
  expect(container.textContent).toBe('@@Manage Team')

  reconnect()
  answer('TeamContainerQuery', teamContainerData(['user1', 'user2', 'user3']))
  await tick()
  expect(container.textContent).toBe('@@Manage Team')
  answer('TeamDashMainQuery', teamDashMainData(['user1', 'user2', 'user3']))
  await tick()
  expect(container.textContent).toBe('@@@Manage Team')
})

test('when the team dashboard fails to refresh after a reconnect, it keeps the teammates it had', async () => {
  const {queryRefs, answer, fail, reconnect, show} = createPage()
  const teamLoad = queryRefs.load<TeamContainerQuery>(teamContainerQuery, {teamId})
  const teamDashLoad = queryRefs.load<TeamDashMainQuery>(teamDashMainQuery, {teamId})
  answer('TeamContainerQuery', teamContainerData(['user1', 'user2']))
  answer('TeamDashMainQuery', teamDashMainData(['user1', 'user2']))
  const teamDashRef = await teamDashLoad
  queryRefs.lease(await teamLoad)
  queryRefs.lease(teamDashRef)
  show(<TeamDashAvatars queryRef={teamDashRef} />)
  await tick()

  reconnect()
  answer('TeamContainerQuery', teamContainerData(['user1', 'user2', 'user3']))
  fail('TeamDashMainQuery')
  await tick()
  expect(container.textContent).toBe('@@Manage Team')
})

test('after a reconnect, a team the viewer joined meanwhile shows once the meetings dashboard has its meetings', async () => {
  const {queryRefs, answer, reconnect, show} = createPage()
  const dashboardVariables = {first: 5, nullId: null}
  const dashboardLoad = queryRefs.load<DashboardQuery>(dashboardQuery, dashboardVariables)
  const meetingsLoad = queryRefs.load<MeetingsDashRouteQuery>(meetingsDashRouteQuery, {})
  answer('DashboardQuery', dashboardData(['team1']))
  answer('MeetingsDashRouteQuery', meetingsDashData(['team1']))
  const meetingsRef = await meetingsLoad
  queryRefs.lease(await dashboardLoad)
  queryRefs.lease(meetingsRef)
  show(<MeetingsDashPage queryRef={meetingsRef} />)
  await tick()
  expect(container.textContent).toBe('team1 standup;')

  reconnect()
  answer('DashboardQuery', dashboardData(['team1', 'team2']))
  await tick()
  expect(container.textContent).toBe('team1 standup;')
  answer('MeetingsDashRouteQuery', meetingsDashData(['team1', 'team2']))
  await tick()
  expect(container.textContent).toBe('team2 standup;team1 standup;')
})

const showTeamDashboard = async ({queryRefs, answer, show}: ReturnType<typeof createPage>) => {
  const teamLoad = queryRefs.load<TeamContainerQuery>(teamContainerQuery, {teamId})
  const teamDashLoad = queryRefs.load<TeamDashMainQuery>(teamDashMainQuery, {teamId})
  answer('TeamContainerQuery', teamContainerData(['user1', 'user2']))
  answer('TeamDashMainQuery', teamDashMainData(['user1', 'user2']))
  const teamDashRef = await teamDashLoad
  queryRefs.lease(await teamLoad)
  queryRefs.lease(teamDashRef)
  show(<TeamDashAvatars queryRef={teamDashRef} />)
  await tick()
  expect(container.textContent).toBe('@@Manage Team')
}

const preloadHistory = async (
  {queryRefs, answer}: ReturnType<typeof createPage>,
  userIds: string[]
) => {
  queryRefs.load<MyDashboardTimelineQuery>(myDashboardTimelineQuery, timelineVariables)
  answer('MyDashboardTimelineQuery', timelineData(userIds))
  await tick()
}

test('a teammate nobody told the team about crashes its dashboard when History lists them', async () => {
  const page = createPage()
  await showTeamDashboard(page)

  await preloadHistory(page, ['user1', 'user2', 'user3'])
  expect(container.textContent).toContain("Cannot destructure property 'isConnected'")
})

test('a teammate added by SCIM shows on the team dashboard without a snackbar, and History keeps them', async () => {
  const page = createPage()
  await showTeamDashboard(page)

  page.receiveTeamEvent(teamMemberAddedPayload('user3', null))
  await tick()
  expect(container.textContent).toBe('@@@Manage Team')
  await preloadHistory(page, ['user1', 'user2', 'user3'])
  expect(container.textContent).toBe('@@@Manage Team')
  expect(page.snackMessages).toEqual([])
})

test('a teammate who auto-joined at sign-up is announced to the team', async () => {
  const page = createPage()
  await showTeamDashboard(page)

  page.receiveTeamEvent(teamMemberAddedPayload('user3', {name: 'Team'}))
  await tick()
  expect(container.textContent).toBe('@@@Manage Team')
  expect(page.snackMessages).toEqual(['user3 just joined team Team'])
})
