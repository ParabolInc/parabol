jest.mock('../getAzureDevOpsManager', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../../utils/logError', () => ({__esModule: true, default: jest.fn()}))

import type {TeamMemberIntegrationAuth} from '../../../postgres/types'
import type {IntegrationProviderAzureDevOps} from '../../../postgres/types/IntegrationProvider'
import logError from '../../../utils/logError'
import RepoAccess from '../../platform/RepoAccess'
import type {RepoFetchCtx} from '../../platform/ServerIntegrationDefinition'
import AzureDevOpsServerManager from '../AzureDevOpsServerManager'
import fetchAvailableAzureDevOpsProjects from '../fetchAvailableAzureDevOpsProjects'
import getAzureDevOpsManager from '../getAzureDevOpsManager'

const mockedGetManager = jest.mocked(getAzureDevOpsManager)
const mockedLogError = jest.mocked(logError)

const WEB_PROJECT_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const OPS_PROJECT_ID = 'd4e5f6a7-b8c9-4d0e-9f2a-3b4c5d6e7f8a'

const ctx = {teamId: 'team1', userId: 'user1', dataLoader: {}} as unknown as RepoFetchCtx

const auth = {
  accessToken: 'access-token',
  userId: 'user1',
  providerUserId: 'ado-member-id'
} as TeamMemberIntegrationAuth

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}})

const projectsResponseByOrganization: Record<string, () => Response> = {
  acme: () => jsonResponse({value: [{id: WEB_PROJECT_ID, name: 'Web'}]}),
  globex: () => jsonResponse({value: [{id: OPS_PROJECT_ID, name: 'Ops'}]})
}

const useOrganizations = (failingOrganization: string, failure: () => Response) => {
  const manager = new AzureDevOpsServerManager(
    auth,
    {} as IntegrationProviderAzureDevOps,
    new RepoAccess('all', [])
  )
  const responseByOrganization = {...projectsResponseByOrganization, [failingOrganization]: failure}
  manager.fetch = jest.fn(async (url: string) => {
    if (url.startsWith('https://app.vssps.visualstudio.com/_apis/accounts')) {
      return jsonResponse({
        value: Object.keys(responseByOrganization).map((accountName) => ({
          accountId: `${accountName}-id`,
          accountName
        }))
      })
    }
    const organization = new URL(url).pathname.split('/')[1]!
    return responseByOrganization[organization]!()
  }) as unknown as typeof manager.fetch
  mockedGetManager.mockResolvedValue(manager)
}

const unauthorizedResponse = () =>
  jsonResponse(
    {
      message: "TF400813: The user 'member1' is not authorized to access this resource.",
      typeKey: 'UnauthorizedRequestException'
    },
    401
  )

describe('fetchAvailableAzureDevOpsProjects', () => {
  it('skips an organization that refuses the user, without logging it, and keeps the rest', async () => {
    useOrganizations('denied', unauthorizedResponse)
    await expect(fetchAvailableAzureDevOpsProjects(ctx)).resolves.toEqual([
      expect.objectContaining({instanceId: 'dev.azure.com/acme', projectId: WEB_PROJECT_ID}),
      expect.objectContaining({instanceId: 'dev.azure.com/globex', projectId: OPS_PROJECT_ID})
    ])
    expect(mockedLogError).not.toHaveBeenCalled()
  })

  it('still logs an organization that fails for another reason', async () => {
    useOrganizations('broken', () => jsonResponse({message: 'Server error'}, 500))
    await expect(fetchAvailableAzureDevOpsProjects(ctx)).resolves.toHaveLength(2)
    expect(mockedLogError).toHaveBeenCalledTimes(1)
    expect(mockedLogError.mock.calls[0]![0]).toHaveProperty('message', 'Server error')
  })
})
