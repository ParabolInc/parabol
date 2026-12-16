import type {GraphQLResolveInfo} from 'graphql'
import type {InternalContext} from '../../../graphql/graphql'
import {githubRequest, gitlabRequest, linearRequest} from '../../../graphql/public/rootSchema'
import {resolveTaskIntegrationLink} from '../../../graphql/resolvers/resolveTaskIntegration'
import type {Task} from '../../../postgres/types'

jest.mock('../../../graphql/public/rootSchema', () => ({
  __esModule: true,
  default: {},
  githubRequest: jest.fn(),
  gitlabRequest: jest.fn(),
  linearRequest: jest.fn()
}))
jest.mock('../../../utils/logError', () => jest.fn())

const mockGitHubRequest = jest.mocked(githubRequest)
const mockGitLabRequest = jest.mocked(gitlabRequest)
const mockLinearRequest = jest.mocked(linearRequest)

beforeEach(() => {
  jest.clearAllMocks()
})

const loaders: Record<string, (key: unknown) => unknown> = {
  freshAuth: () => ({accessToken: 'token', providerId: 1}),
  githubAuth: () => ({accessToken: 'token'}),
  integrationProviders: () => ({serverBaseUrl: 'https://gitlab.example.com'}),
  atlassianCloudName: () => 'acme',
  jiraIssue: () => ({
    cloudId: 'cloud1',
    issueKey: 'PROJ-42',
    summary: 'Fix login',
    teamId: 'team1',
    userId: 'user1'
  }),
  integrationIssue: () => null
}

const readLink = (integration: Record<string, unknown> | null) =>
  resolveTaskIntegrationLink(
    {id: 'task1', teamId: 'team1', integration} as unknown as Task,
    {
      authToken: {sub: 'user1'},
      dataLoader: {get: (name: string) => ({load: async (key: unknown) => loaders[name]!(key)})}
    } as unknown as InternalContext,
    {} as GraphQLResolveInfo
  )

const sentQuery = (request: jest.Mock) => (request.mock.calls[0]![0] as {query: string}).query

test('a task with no integration has no link', async () => {
  expect(await readLink(null)).toBeNull()
})

test('a Linear issue links by its identifier', async () => {
  mockLinearRequest.mockResolvedValue({
    errors: null,
    data: {
      issue: {identifier: 'ENG-123', url: 'https://linear.app/acme/issue/ENG-123', title: 'Ship it'}
    }
  })
  expect(
    await readLink({service: 'linear', accessUserId: 'user1', issueId: 'uuid1', repoId: 'team1'})
  ).toEqual({
    service: 'linear',
    identifier: 'ENG-123',
    url: 'https://linear.app/acme/issue/ENG-123',
    title: 'Ship it'
  })
  expect(sentQuery(mockLinearRequest)).toContain('identifier url title')
})

test('a GitHub issue links by its repository and number', async () => {
  mockGitHubRequest.mockResolvedValue({
    errors: null,
    data: {
      repository: {
        issue: {
          number: 42,
          url: 'https://github.com/acme/app/issues/42',
          title: 'Crash on save',
          repository: {nameWithOwner: 'acme/app'}
        }
      }
    }
  })
  expect(
    await readLink({
      service: 'github',
      accessUserId: 'user1',
      nameWithOwner: 'acme/app',
      issueNumber: 42
    })
  ).toEqual({
    service: 'github',
    identifier: 'acme/app#42',
    url: 'https://github.com/acme/app/issues/42',
    title: 'Crash on save'
  })
})

test('a GitLab issue links by its full reference', async () => {
  mockGitLabRequest.mockResolvedValue({
    errors: null,
    data: {
      issue: {
        reference: 'acme/app#7',
        webUrl: 'https://gitlab.example.com/acme/app/-/issues/7',
        title: 'Slow page'
      }
    }
  })
  expect(
    await readLink({
      service: 'gitlab',
      accessUserId: 'user1',
      gid: 'gid://gitlab/Issue/7',
      providerId: 1
    })
  ).toEqual({
    service: 'gitlab',
    identifier: 'acme/app#7',
    url: 'https://gitlab.example.com/acme/app/-/issues/7',
    title: 'Slow page'
  })
  expect(sentQuery(mockGitLabRequest)).toContain('reference(full: true) webUrl title')
})

test('a Jira issue links by its key on the Atlassian site', async () => {
  expect(
    await readLink({service: 'jira', accessUserId: 'user1', cloudId: 'cloud1', issueKey: 'PROJ-42'})
  ).toEqual({
    service: 'jira',
    identifier: 'PROJ-42',
    url: 'https://acme.atlassian.net/browse/PROJ-42',
    title: 'Fix login'
  })
})

test('a Jira Server issue links by its key on its own host', async () => {
  loaders.integrationIssue = () => ({
    service: 'jiraServer',
    issueKey: 'OPS-9',
    self: 'https://jira.example.com/rest/api/2/issue/10009',
    summary: 'Rotate keys'
  })
  expect(
    await readLink({
      service: 'jiraServer',
      accessUserId: 'user1',
      providerId: 1,
      repositoryId: '1',
      issueId: '10009'
    })
  ).toEqual({
    service: 'jiraServer',
    identifier: 'OPS-9',
    url: 'https://jira.example.com/browse/OPS-9',
    title: 'Rotate keys'
  })
})

test('an Azure DevOps work item links by its id', async () => {
  loaders.integrationIssue = () => ({
    service: 'azureDevOps',
    id: '314',
    url: 'https://dev.azure.com/acme/app/_workitems/edit/314',
    title: 'Add export'
  })
  expect(
    await readLink({
      service: 'azureDevOps',
      accessUserId: 'user1',
      instanceId: 'dev.azure.com/acme',
      projectKey: 'app',
      issueKey: '314'
    })
  ).toEqual({
    service: 'azureDevOps',
    identifier: '314',
    url: 'https://dev.azure.com/acme/app/_workitems/edit/314',
    title: 'Add export'
  })
})

test('a ClickUp task links by its custom id, falling back to its task id', async () => {
  const clickupIntegration = {
    service: 'clickup',
    accessUserId: 'user1',
    workspaceId: 'w1',
    taskId: 'abc'
  }
  loaders.integrationIssue = () => ({
    service: 'clickup',
    taskId: 'abc',
    customId: 'APP-5',
    url: 'https://app.clickup.com/t/abc',
    title: 'Tidy docs'
  })
  expect(await readLink(clickupIntegration)).toMatchObject({
    service: 'clickup',
    identifier: 'APP-5'
  })
  loaders.integrationIssue = () => ({
    service: 'clickup',
    taskId: 'abc',
    customId: null,
    url: 'https://app.clickup.com/t/abc',
    title: 'Tidy docs'
  })
  expect(await readLink(clickupIntegration)).toMatchObject({identifier: 'abc'})
})

test('an issue the stored access can no longer read has no link', async () => {
  mockLinearRequest.mockResolvedValue({errors: null, data: {issue: null}})
  expect(
    await readLink({service: 'linear', accessUserId: 'user1', issueId: 'uuid1', repoId: 'team1'})
  ).toBeNull()
  loaders.integrationIssue = () => null
  expect(
    await readLink({service: 'clickup', accessUserId: 'user1', workspaceId: 'w1', taskId: 'abc'})
  ).toBeNull()
})
