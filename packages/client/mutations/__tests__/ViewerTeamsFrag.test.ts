import {
  type ConcreteRequest,
  commitMutation,
  createOperationDescriptor,
  createReaderSelector,
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RecordSourceSelectorProxy,
  Store,
  type Variables
} from 'relay-runtime'
import AcceptTeamInvitationMutationRequest from '../../__generated__/AcceptTeamInvitationMutation.graphql'
import AddOrgMutationRequest from '../../__generated__/AddOrgMutation.graphql'
import AddTeamMutationRequest from '../../__generated__/AddTeamMutation.graphql'
import JoinTeamMutationRequest from '../../__generated__/JoinTeamMutation.graphql'
import MeetingsDashRouteQuery from '../../__generated__/MeetingsDashRouteQuery.graphql'
import MyDashboardTasksAndHeaderQuery from '../../__generated__/MyDashboardTasksAndHeaderQuery.graphql'
import MyDashboardTimelineQuery from '../../__generated__/MyDashboardTimelineQuery.graphql'
import TeamSubscriptionRequest from '../../__generated__/TeamSubscription.graphql'
import UserColumnsContainerViewer, {
  type UserColumnsContainer_viewer$data
} from '../../__generated__/UserColumnsContainer_viewer.graphql'
import type Atmosphere from '../../Atmosphere'
import {acceptTeamInvitationNotificationUpdater} from '../AcceptTeamInvitationMutation'
import {addOrgMutationNotificationUpdater} from '../AddOrgMutation'
import {addTeamMutationNotificationUpdater} from '../AddTeamMutation'
import JoinTeamMutation from '../JoinTeamMutation'
import fillUnsentPayloadFields from './fillUnsentPayloadFields'
import listFragmentsMissingData from './listFragmentsMissingData'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (graphqlSource: TemplateStringsArray) => {
    const [, documentName] = graphqlSource[0]!.match(/(?:fragment|mutation) (\w+)/)!
    return jest.requireActual(`../../__generated__/${documentName}.graphql`).default
  }
}))

const viewerId = 'user1'
const newTeamId = 'team2'
const organization = {
  id: 'org1',
  name: 'Acme',
  isPaid: true,
  lockedAt: null,
  tier: 'team',
  billingTier: 'team'
}
const existingTeam = {
  id: 'team1',
  name: 'Core',
  orgId: organization.id,
  organization,
  teamMembers: [
    {
      id: `${viewerId}::team1`,
      userId: viewerId,
      user: {id: viewerId, userId: viewerId, preferredName: 'Ana'}
    }
  ],
  activeMeetings: [],
  activeMeetingSeries: []
}
const newTeam = {
  id: newTeamId,
  teamId: newTeamId,
  name: 'Platform',
  teamName: 'Platform',
  orgId: organization.id,
  sortOrder: 'a1',
  tier: 'team',
  isViewerOnTeam: true,
  organization: {
    ...organization,
    teams: [{id: newTeamId, name: 'Platform', isViewerOnTeam: true}]
  },
  activeMeetings: [],
  activeMeetingSeries: [],
  agendaItems: [],
  membersByName: [
    {id: `${viewerId}::${newTeamId}`, userId: viewerId, user: {id: viewerId, preferredName: 'Ana'}}
  ]
}
const newTeamMember = {
  id: `${viewerId}::${newTeamId}`,
  teamId: newTeamId,
  userId: viewerId,
  user: {id: viewerId, preferredName: 'Ana', picture: null, isConnected: true}
}

const tasksPageVariables = {after: null, userIds: [viewerId], teamIds: null}
const viewerTeamsPages: [string, ConcreteRequest, Variables][] = [
  ['tasks', MyDashboardTasksAndHeaderQuery, tasksPageVariables],
  ['meetings', MeetingsDashRouteQuery, {}],
  [
    'timeline',
    MyDashboardTimelineQuery,
    {first: 10, after: null, userIds: null, eventTypes: null, teamIds: null, archived: false}
  ]
]

const createTestAtmosphere = (response: GraphQLResponse) => {
  const environment = new Environment({
    network: Network.create(async () => response),
    store: new Store(new RecordSource())
  })
  viewerTeamsPages.forEach(([, query, variables]) => {
    environment.commitPayload(
      createOperationDescriptor(query, variables),
      fillUnsentPayloadFields(query, {
        viewer: {id: viewerId, organizations: [organization], teams: [existingTeam]}
      })
    )
  })
  return Object.assign(environment, {eventEmitter: {emit: jest.fn()}}) as unknown as Atmosphere
}

const listPagesMissingData = (atmosphere: Atmosphere) =>
  viewerTeamsPages.flatMap(([pageName, query, variables]) => {
    const {data} = atmosphere.lookup(createOperationDescriptor(query, variables).fragment)
    return listFragmentsMissingData(atmosphere, data).map((missing) => `${pageName}: ${missing}`)
  })

const joinTeam = (atmosphere: Atmosphere) =>
  new Promise<void>((resolve, reject) => {
    JoinTeamMutation(
      atmosphere,
      {teamId: newTeamId},
      {onCompleted: () => resolve(), onError: reject}
    )
  })

const commitWithUpdater = (
  atmosphere: Atmosphere,
  request: ConcreteRequest,
  variables: Variables,
  updater: (store: RecordSourceSelectorProxy) => void
) =>
  new Promise<void>((resolve, reject) => {
    commitMutation(atmosphere, {
      mutation: request,
      variables,
      updater,
      onCompleted: () => resolve(),
      onError: reject
    })
  })

const joinTeamResponse = {
  joinTeam: {
    viewer: {id: viewerId, teams: [{id: existingTeam.id}, {id: newTeamId}]},
    team: newTeam,
    teamMember: newTeamMember
  }
}

const addedTeamPayloads = [
  {
    mutation: 'joinTeam',
    request: JoinTeamMutationRequest,
    response: joinTeamResponse,
    addTeam: joinTeam
  },
  {
    mutation: 'acceptTeamInvitation',
    request: AcceptTeamInvitationMutationRequest,
    response: {acceptTeamInvitation: {team: newTeam, teamMember: newTeamMember}},
    addTeam: (atmosphere: Atmosphere) =>
      commitWithUpdater(
        atmosphere,
        AcceptTeamInvitationMutationRequest,
        {invitationToken: 'invitationToken1'},
        (store) =>
          acceptTeamInvitationNotificationUpdater(store.getRootField('acceptTeamInvitation')!, {
            atmosphere,
            store
          })
      )
  },
  {
    mutation: 'addTeam',
    request: AddTeamMutationRequest,
    response: {addTeam: {team: newTeam}},
    addTeam: (atmosphere: Atmosphere) =>
      commitWithUpdater(
        atmosphere,
        AddTeamMutationRequest,
        {newTeam: {orgId: organization.id, name: newTeam.name, isPublic: false}},
        (store) =>
          addTeamMutationNotificationUpdater(store.getRootField('addTeam')!, {atmosphere, store})
      )
  },
  {
    mutation: 'addOrg',
    request: AddOrgMutationRequest,
    response: {addOrg: {organization, team: newTeam}},
    addTeam: (atmosphere: Atmosphere) =>
      commitWithUpdater(
        atmosphere,
        AddOrgMutationRequest,
        {newTeam: {name: newTeam.name}, orgName: organization.name},
        (store) =>
          addOrgMutationNotificationUpdater(store.getRootField('addOrg')!, {atmosphere, store})
      )
  }
]

let consoleErrors: unknown[][]

beforeEach(() => {
  consoleErrors = []
  jest.spyOn(console, 'error').mockImplementation((...errorArgs: unknown[]) => {
    consoleErrors.push(errorArgs)
  })
})

afterEach(() => {
  jest.restoreAllMocks()
  expect(consoleErrors).toEqual([])
})

test('a joined team carries the members the tasks page filters its teams by', async () => {
  const atmosphere = createTestAtmosphere({
    data: fillUnsentPayloadFields(JoinTeamMutationRequest, joinTeamResponse)
  })
  await joinTeam(atmosphere)
  const tasksPage = createOperationDescriptor(MyDashboardTasksAndHeaderQuery, tasksPageVariables)
  const {data} = atmosphere.lookup(
    createReaderSelector(
      UserColumnsContainerViewer,
      viewerId,
      tasksPageVariables,
      tasksPage.request
    )
  )
  const tasksPageTeams = (data as UserColumnsContainer_viewer$data | null)?.teams
  expect(tasksPageTeams?.map(({id, teamMembers}) => ({id, teamMembers}))).toEqual([
    {id: existingTeam.id, teamMembers: [{userId: viewerId}]},
    {id: newTeamId, teamMembers: [{userId: viewerId}]}
  ])
})

test.each(addedTeamPayloads)(
  'every page that lists the viewer’s teams reads a team from $mutation whole',
  async ({request, response, addTeam}) => {
    const atmosphere = createTestAtmosphere({data: fillUnsentPayloadFields(request, response)})
    await addTeam(atmosphere)
    const viewerTeamIds = atmosphere.getStore().getSource().get(viewerId)?.teams
    expect(viewerTeamIds).toEqual({__refs: expect.arrayContaining([existingTeam.id, newTeamId])})
    expect(listPagesMissingData(atmosphere)).toEqual([])
  }
)

test('a teammate joining one of the viewer’s teams leaves the viewer’s own team list alone', () => {
  const atmosphere = createTestAtmosphere({data: {}})
  const unloadedTeamId = 'team3'
  atmosphere.commitPayload(
    createOperationDescriptor(TeamSubscriptionRequest, {}),
    fillUnsentPayloadFields(TeamSubscriptionRequest, {
      teamSubscription: {
        fieldName: 'JoinTeamPayload',
        JoinTeamPayload: {
          viewer: {id: viewerId, teams: [{id: existingTeam.id}, {id: unloadedTeamId}]},
          team: {id: existingTeam.id, name: existingTeam.name},
          teamMember: {
            id: `teammate1::${existingTeam.id}`,
            teamId: existingTeam.id,
            userId: 'teammate1',
            user: {id: 'teammate1', preferredName: 'Bo', picture: null, isConnected: true}
          }
        }
      }
    })
  )
  expect(atmosphere.getStore().getSource().get(viewerId)?.teams).toEqual({
    __refs: [existingTeam.id]
  })
  expect(listPagesMissingData(atmosphere)).toEqual([])
})
