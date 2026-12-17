import type {DataLoaderWorker} from '../../../graphql/graphql'
import loadMattermostPluginProvider from '../loadMattermostPluginProvider'

const teamId = 'team1'
const orgId = 'org1'
const globalPlugin = {id: 1, service: 'mattermost', authStrategy: 'sharedSecret', scope: 'global'}
const orgPlugin = {id: 2, service: 'mattermost', authStrategy: 'sharedSecret', scope: 'org', orgId}
const orgWebhook = {id: 3, service: 'mattermost', authStrategy: 'webhook', scope: 'org', orgId}
const otherOrgPlugin = {...orgPlugin, id: 4, orgId: 'org2'}

const makeDataLoader = (providers: object[]) => {
  const loadProviders = jest.fn(async () => providers)
  const dataLoader = {
    get: (loaderName: string) => ({
      load:
        loaderName === 'teams'
          ? async (id: string) => (id === teamId ? {orgId} : null)
          : loadProviders
    })
  } as unknown as DataLoaderWorker
  return {dataLoader, loadProviders}
}

test("the team's org provider wins over the global one", async () => {
  const {dataLoader, loadProviders} = makeDataLoader([globalPlugin, orgWebhook, orgPlugin])
  expect(await loadMattermostPluginProvider(dataLoader, teamId)).toBe(orgPlugin)
  expect(loadProviders).toHaveBeenCalledWith({service: 'mattermost', orgIds: [orgId], teamIds: []})
})

test('the global provider is used when the org pinned no server', async () => {
  const {dataLoader} = makeDataLoader([orgWebhook, otherOrgPlugin, globalPlugin])
  expect(await loadMattermostPluginProvider(dataLoader, teamId)).toBe(globalPlugin)
})

test('no provider when neither the org nor the instance set one up', async () => {
  const {dataLoader} = makeDataLoader([orgWebhook])
  expect(await loadMattermostPluginProvider(dataLoader, teamId)).toBeUndefined()
})

test('no provider for a team that does not exist', async () => {
  const {dataLoader} = makeDataLoader([globalPlugin])
  expect(await loadMattermostPluginProvider(dataLoader, 'missingTeam')).toBeUndefined()
})
