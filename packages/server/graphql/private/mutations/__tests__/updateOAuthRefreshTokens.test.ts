import type {GraphQLResolveInfo} from 'graphql'
import type RootDataLoader from '../../../../dataloader/RootDataLoader'
import refreshAtlassianAuth from '../../../../integrations/jira/refreshAtlassianAuth'
import getKysely from '../../../../postgres/getKysely'
import type {GQLContext} from '../../../graphql'
import updateOAuthRefreshTokens from '../updateOAuthRefreshTokens'

jest.mock('../../../../postgres/getKysely')
jest.mock('../../../../integrations/jira/refreshAtlassianAuth')

type StaleLogin = {id: number; userId: string; providerId: number}

const JIRA_PROVIDER_ID = 1
const OTHER_PROVIDER_ID = 2

const mockStaleLogins = (staleLogins: StaleLogin[]) => {
  const chain = {
    selectFrom: jest.fn(),
    select: jest.fn(),
    where: jest.fn(),
    $narrowType: jest.fn(),
    execute: jest.fn().mockResolvedValue(staleLogins)
  }
  chain.selectFrom.mockReturnValue(chain)
  chain.select.mockReturnValue(chain)
  chain.where.mockReturnValue(chain)
  chain.$narrowType.mockReturnValue(chain)
  ;(getKysely as jest.Mock).mockReturnValue(chain)
  return chain
}

const refreshStaleTokens = () => {
  if (typeof updateOAuthRefreshTokens !== 'function')
    throw new Error('Expected a resolver function')
  const integrationProviders = {
    loadNonNull: async (providerId: number) => ({
      id: providerId,
      service: providerId === JIRA_PROVIDER_ID ? 'jira' : 'gitlab'
    })
  }
  const dataLoader = {get: () => integrationProviders} as unknown as RootDataLoader
  return updateOAuthRefreshTokens(
    {},
    {updatedBefore: new Date()},
    {dataLoader} as unknown as GQLContext,
    {} as GraphQLResolveInfo
  )
}

beforeEach(() => jest.clearAllMocks())

test('refreshes every stale login a few at a time instead of in one burst', async () => {
  const staleLogins = Array.from({length: 40}, (_, idx) => ({
    id: idx,
    userId: `user${idx}`,
    providerId: JIRA_PROVIDER_ID
  }))
  const chain = mockStaleLogins([...staleLogins])
  let inFlightCount = 0
  let peakInFlightCount = 0
  const refreshedIntegrationIds: number[] = []
  ;(refreshAtlassianAuth as jest.Mock).mockImplementation(async (auth: StaleLogin) => {
    inFlightCount++
    peakInFlightCount = Math.max(peakInFlightCount, inFlightCount)
    await new Promise((resolve) => setTimeout(resolve, 1))
    inFlightCount--
    refreshedIntegrationIds.push(auth.id)
    return auth.id === 7 ? null : auth
  })
  await expect(refreshStaleTokens()).resolves.toBe(39)
  expect(chain.selectFrom).toHaveBeenCalledWith('Integration')
  expect(peakInFlightCount).toBe(3)
  expect(refreshedIntegrationIds.sort((a, b) => a - b)).toEqual(staleLogins.map(({id}) => id))
})

test('refreshes both logins of a user who has two Atlassian accounts', async () => {
  mockStaleLogins([
    {id: 1, userId: 'user1', providerId: JIRA_PROVIDER_ID},
    {id: 2, userId: 'user1', providerId: JIRA_PROVIDER_ID}
  ])
  ;(refreshAtlassianAuth as jest.Mock).mockImplementation(async (auth: StaleLogin) => auth)
  await expect(refreshStaleTokens()).resolves.toBe(2)
})

test('skips a login whose provider is not Jira', async () => {
  mockStaleLogins([{id: 1, userId: 'user1', providerId: OTHER_PROVIDER_ID}])
  await expect(refreshStaleTokens()).resolves.toBe(0)
  expect(refreshAtlassianAuth).not.toHaveBeenCalled()
})
