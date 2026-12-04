import {commitLocalUpdate, Environment, Network, RecordSource, Store} from 'relay-runtime'
import type Atmosphere from '../../Atmosphere'
import {archiveTeamTeamUpdater} from '../ArchiveTeamMutation'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))

const viewerId = 'user1'

// a page that never asked for the viewer's organizations, like a meeting, holds no organizations field at all
const createEnvironment = () =>
  new Environment({
    network: Network.create(async () => ({data: {}})),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: viewerId}},
        [viewerId]: {
          __id: viewerId,
          __typename: 'User',
          id: viewerId,
          teams: {__refs: ['team1', 'team2']}
        },
        team1: {__id: 'team1', __typename: 'Team', id: 'team1'},
        team2: {__id: 'team2', __typename: 'Team', id: 'team2'}
      })
    )
  })

const archiveTeam = (environment: Environment, teamId: string | null) => {
  commitLocalUpdate(environment, (store) => {
    const payload = store.create('client:archiveTeam', 'ArchiveTeamPayload')
    if (teamId) payload.setLinkedRecord(store.get(teamId)!, 'team')
    else payload.setValue(null, 'team')
    archiveTeamTeamUpdater(payload, {atmosphere: {} as Atmosphere, store})
  })
}

const readViewerTeamIds = (environment: Environment) =>
  (environment.getStore().getSource().get(viewerId)?.teams as {__refs: string[]}).__refs

test('an archived team leaves the viewer’s teams when the store never fetched their organizations', () => {
  const environment = createEnvironment()
  archiveTeam(environment, 'team1')
  expect(readViewerTeamIds(environment)).toEqual(['team2'])
})

test('an archive payload without its team changes nothing', () => {
  const environment = createEnvironment()
  archiveTeam(environment, null)
  expect(readViewerTeamIds(environment)).toEqual(['team1', 'team2'])
})
