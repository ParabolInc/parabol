import {
  createOperationDescriptor,
  createReaderSelector,
  Environment,
  Network,
  RecordSource,
  Store
} from 'relay-runtime'
import MyDashboardTasksAndHeaderQuery from '../../__generated__/MyDashboardTasksAndHeaderQuery.graphql'
import UserColumnsContainerViewer from '../../__generated__/UserColumnsContainer_viewer.graphql'
import type Atmosphere from '../../Atmosphere'
import AddTeamMutation from '../AddTeamMutation'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/AddTeamMutation.graphql').default
}))

const viewerId = 'user1'
const newTeamId = 'team2'
const newTeamMemberId = `${viewerId}::${newTeamId}`

const createTestAtmosphere = () =>
  new Environment({
    network: Network.create(async () => ({
      data: {
        addTeam: {
          invitees: [],
          removedSuggestedActionId: null,
          team: {
            id: newTeamId,
            name: 'Platform',
            membersByName: [
              {
                id: newTeamMemberId,
                userId: viewerId,
                user: {id: viewerId, preferredName: 'Ana'}
              }
            ]
          }
        }
      }
    })),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: viewerId}},
        [viewerId]: {__id: viewerId, __typename: 'User', id: viewerId, teams: {__refs: []}}
      })
    )
  }) as unknown as Atmosphere

describe('AddTeamMutation', () => {
  it('gives the new team the members the tasks page filters by', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const atmosphere = createTestAtmosphere()
    await new Promise<void>((resolve, reject) => {
      AddTeamMutation(
        atmosphere,
        {newTeam: {orgId: 'org1', name: 'Platform', isPublic: false}},
        {
          navigate: jest.fn(),
          onCompleted: () => resolve(),
          onError: reject,
          showTeamCreatedToast: false
        }
      )
    })
    const tasksPageVariables = {after: null, userIds: [viewerId], teamIds: null}
    const tasksPage = createOperationDescriptor(MyDashboardTasksAndHeaderQuery, tasksPageVariables)
    const selector = createReaderSelector(
      UserColumnsContainerViewer,
      viewerId,
      tasksPageVariables,
      tasksPage.request
    )
    const {data} = atmosphere.lookup(selector)
    expect(data?.teams).toEqual([
      expect.objectContaining({id: newTeamId, teamMembers: [{userId: viewerId}]})
    ])
  })
})
