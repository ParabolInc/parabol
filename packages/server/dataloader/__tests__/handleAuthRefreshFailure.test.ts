import {Response} from '@whatwg-node/fetch'
import {authorizeOAuth2} from '../../integrations/helpers/authorizeOAuth2'
import getKysely from '../../postgres/getKysely'
import expireIntegration from '../../postgres/queries/expireIntegration'
import {requestUntrusted} from '../../utils/fetchUntrusted'
import {Logger} from '../../utils/Logger'
import logError from '../../utils/logError'
import {OAuth2TokenError} from '../../utils/OAuth2TokenError'
import {ThirdPartyResponseError} from '../../utils/ThirdPartyResponseError'
import handleAuthRefreshFailure from '../handleAuthRefreshFailure'

jest.mock('../../utils/fetchUntrusted', () => ({requestUntrusted: jest.fn()}))
jest.mock('../../postgres/getKysely')
jest.mock('../../postgres/queries/expireIntegration', () => {
  const actual = jest.requireActual<typeof import('../../postgres/queries/expireIntegration')>(
    '../../postgres/queries/expireIntegration'
  )
  return {__esModule: true, default: jest.fn(actual.default)}
})
jest.mock('../../utils/logError')

const auth = {
  id: 42,
  userId: 'user1',
  teamId: 'team1',
  service: 'gcal' as const,
  accessToken: 'old'
}

const storedTokens = {
  accessToken: 'old',
  refreshToken: 'refresh-old',
  scopes: 'calendar',
  expiresAt: null
}

const mockIntegrationTable = (currentTokens: typeof storedTokens | undefined) => {
  const chain = {
    selectFrom: jest.fn(),
    select: jest.fn(),
    updateTable: jest.fn(),
    set: jest.fn(),
    where: jest.fn(),
    executeTakeFirst: jest.fn().mockResolvedValue(currentTokens),
    execute: jest.fn().mockResolvedValue(undefined)
  }
  chain.selectFrom.mockReturnValue(chain)
  chain.select.mockReturnValue(chain)
  chain.updateTable.mockReturnValue(chain)
  chain.set.mockReturnValue(chain)
  chain.where.mockReturnValue(chain)
  ;(getKysely as jest.Mock).mockReturnValue(chain)
  return chain
}

describe('handleAuthRefreshFailure', () => {
  beforeEach(() => jest.clearAllMocks())

  it('returns the tokens a concurrent refresh already rotated without logging or expiring the login', async () => {
    const tokensRotatedElsewhere = {...storedTokens, accessToken: 'new'}
    const chain = mockIntegrationTable(tokensRotatedElsewhere)
    await expect(handleAuthRefreshFailure(new Error('invalid_grant'), auth)).resolves.toBe(
      tokensRotatedElsewhere
    )
    expect(chain.selectFrom).toHaveBeenCalledWith('Integration')
    expect(chain.where).toHaveBeenCalledWith('id', '=', 42)
    expect(chain.updateTable).not.toHaveBeenCalled()
    expect(logError).not.toHaveBeenCalled()
  })

  it('logs with user and team/service tags and expires the login when the provider rejects our client', async () => {
    const chain = mockIntegrationTable(storedTokens)
    const error = new OAuth2TokenError('Unauthorized', 'invalid_client')
    await expect(handleAuthRefreshFailure(error, auth)).resolves.toBeNull()
    expect(logError).toHaveBeenCalledWith(error, {
      userId: 'user1',
      tags: {teamId: 'team1', service: 'gcal'}
    })
    expect(chain.updateTable).toHaveBeenCalledWith('Integration')
    expect(chain.set).toHaveBeenCalledWith({isActive: false, expiredAt: expect.anything()})
    expect(chain.where).toHaveBeenCalledWith('id', '=', 42)
    expect(chain.execute).toHaveBeenCalledTimes(1)
  })

  it('leaves out the team tag for a login that was not read for a team', async () => {
    mockIntegrationTable(storedTokens)
    const {teamId: _teamId, ...authWithoutTeam} = auth
    const error = new OAuth2TokenError('Unauthorized', 'invalid_client')
    await expect(handleAuthRefreshFailure(error, authWithoutTeam)).resolves.toBeNull()
    expect(logError).toHaveBeenCalledWith(error, {userId: 'user1', tags: {service: 'gcal'}})
    expect(expireIntegration).toHaveBeenCalledWith(42)
  })

  it('expires the login without logging an error when the provider says the grant is dead', async () => {
    mockIntegrationTable(storedTokens)
    const logWarn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})
    jest.mocked(requestUntrusted).mockResolvedValue(
      new Response(
        '{"error":"unauthorized_client","error_description":"Token was globally revoked"}',
        {
          status: 403,
          headers: {'content-type': 'application/json'}
        }
      )
    )
    const error = await authorizeOAuth2({authUrl: 'https://auth.atlassian.com/oauth/token'})
    await expect(handleAuthRefreshFailure(error as Error, auth)).resolves.toBeNull()
    expect(logError).not.toHaveBeenCalled()
    expect(logWarn).toHaveBeenCalledWith(error, {
      userId: 'user1',
      tags: {teamId: 'team1', service: 'gcal'}
    })
    expect(expireIntegration).toHaveBeenCalledWith(42)
  })

  it('keeps the grant when the provider answered with something other than an OAuth2 verdict', async () => {
    const chain = mockIntegrationTable(storedTokens)
    const error = new ThirdPartyResponseError('Received non-JSON OAuth2 Response', {
      integration: 'oauth2',
      method: 'POST',
      endpoint: 'auth.example.com/oauth/token',
      path: '/oauth/token',
      status: 503,
      contentType: 'text/html',
      body: '<html>Service Unavailable</html>'
    })
    await expect(handleAuthRefreshFailure(error, auth)).resolves.toBeNull()
    expect(logError).toHaveBeenCalledWith(error, {
      userId: 'user1',
      tags: {teamId: 'team1', service: 'gcal'}
    })
    expect(chain.updateTable).not.toHaveBeenCalled()
    expect(expireIntegration).not.toHaveBeenCalled()
  })

  it('keeps the grant when the token endpoint answers a JSON 503 without a token', async () => {
    const chain = mockIntegrationTable(storedTokens)
    jest.mocked(requestUntrusted).mockResolvedValue(
      new Response('{"message":"Service Unavailable"}', {
        status: 503,
        headers: {'content-type': 'application/json'}
      })
    )
    const error = await authorizeOAuth2({authUrl: 'https://auth.example.com/oauth/token'})
    expect(error).toBeInstanceOf(ThirdPartyResponseError)
    await expect(handleAuthRefreshFailure(error as Error, auth)).resolves.toBeNull()
    expect(chain.updateTable).not.toHaveBeenCalled()
    expect(expireIntegration).not.toHaveBeenCalled()
  })

  it('still expires the login when it was already deactivated elsewhere', async () => {
    const chain = mockIntegrationTable(undefined)
    await expect(handleAuthRefreshFailure(new Error('x'), auth)).resolves.toBeNull()
    expect(chain.execute).toHaveBeenCalledTimes(1)
  })
})
