import type {DataLoaderWorker} from '../../graphql/graphql'
import type {ResourceGrants} from '../../graphql/public/ResourceGrants'
import getAPIAuthToken from '../getAPIAuthToken'

jest.mock('../recordUserActivity', () => ({__esModule: true, default: jest.fn(async () => {})}))

const dataLoader = {
  get: (name: string) => ({
    load: async () => (name === 'users' ? {id: 'user1', isRemoved: false} : ['team1'])
  })
} as unknown as DataLoaderWorker
const resourceGrants = {hasTeam: async () => true} as unknown as ResourceGrants

test('an OAuth request keeps the client it was issued to, so a resolver can tell which app sent it', async () => {
  const authToken = await getAPIAuthToken(
    {userId: 'user1', scopes: [], aud: 'action-oauth2', clientId: 'client1', resourceGrants},
    dataLoader
  )
  expect(authToken).toMatchObject({aud: 'action-oauth2', client_id: 'client1', tms: ['team1']})
})
