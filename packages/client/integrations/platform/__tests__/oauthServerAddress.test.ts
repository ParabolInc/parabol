import {Window} from 'happy-dom'
import type Atmosphere from '../../../Atmosphere'
import CreateOAuth1AuthorizeUrlMutation from '../../../mutations/CreateOAuth1AuthorizeUrlMutation'
import {ERROR_INVALID_SERVER_ADDRESS} from '../../../utils/oauthPopupError'
import GitLabClientManager from '../../gitlab/GitLabClientManager'
import JiraServerClientManager from '../../jiraServer/JiraServerClientManager'
import LinearClientManager from '../../linear/LinearClientManager'

jest.mock('../../../components/AuthProvider', () => ({OAUTH_LOCAL_STORAGE_KEY: 'oauth'}))
jest.mock('../../../mutations/AddTeamMemberIntegrationAuthMutation', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../mutations/CreateOAuth1AuthorizeUrlMutation', () => ({
  __esModule: true,
  default: jest.fn()
}))

const atmosphere = {} as Atmosphere
const mutationProps = {
  submitting: false,
  submitMutation: jest.fn(),
  onCompleted: jest.fn(),
  onError: jest.fn()
}
const happyWindow = new Window({url: 'https://parabol.example.com/'})
const popup = {location: {href: ''}, close: jest.fn()}
const openPopup = jest.fn((..._args: string[]) => popup)

const connectToGitLab = (serverBaseUrl: string) =>
  GitLabClientManager.openOAuth(
    atmosphere,
    'provider1',
    'client1',
    serverBaseUrl,
    'team1',
    mutationProps
  )

const connectToLinear = (serverBaseUrl: string) =>
  LinearClientManager.openOAuth(
    atmosphere,
    'team1',
    {id: 'provider1', clientId: 'client1', serverBaseUrl},
    mutationProps
  )

beforeAll(() => {
  Object.assign(happyWindow, {open: openPopup})
  Object.assign(globalThis, {window: happyWindow, localStorage: happyWindow.localStorage})
})

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  popup.location.href = ''
})

afterEach(() => {
  jest.useRealTimers()
})

afterAll(() => happyWindow.happyDOM.close())

describe.each([
  ['GitLab', connectToGitLab],
  ['Linear', connectToLinear]
])('connecting to %s', (_service, connect) => {
  it.each([
    ['https://service.example.com', 'https://service.example.com/oauth/authorize'],
    ['http://service.example.com:8080', 'http://service.example.com:8080/oauth/authorize']
  ])('opens the sign-in page on %s', async (serverBaseUrl, authorizeUrl) => {
    await connect(serverBaseUrl)
    expect(openPopup).toHaveBeenCalledTimes(1)
    expect(openPopup.mock.calls[0]![0]!.split('?')[0]).toBe(authorizeUrl)
    expect(mutationProps.onError).not.toHaveBeenCalled()
  })

  it.each(['ftp://service.example.com', 'mailto:jane@example.com', 'service.example.com'])(
    'reports the address %s and opens nothing',
    async (serverBaseUrl) => {
      await connect(serverBaseUrl)
      expect(mutationProps.onError).toHaveBeenCalledWith({message: ERROR_INVALID_SERVER_ADDRESS})
      expect(openPopup).not.toHaveBeenCalled()
    }
  )
})

describe('connecting to Jira Server', () => {
  const connectToJiraServer = (url: string | null) => {
    JiraServerClientManager.openOAuth(atmosphere, 'provider1', 'team1', mutationProps)
    const {onCompleted} = jest.mocked(CreateOAuth1AuthorizeUrlMutation).mock.calls[0]![2]
    onCompleted!({createOAuth1AuthorizeUrl: {url}}, null)
  }

  it('sends the popup to the sign-in page', () => {
    const authorizeUrl = 'https://jira.example.com/plugins/servlet/oauth/authorize?oauth_token=1'
    connectToJiraServer(authorizeUrl)
    expect(popup.location.href).toBe(authorizeUrl)
    expect(mutationProps.onError).not.toHaveBeenCalled()
  })

  it.each([
    'ftp://jira.example.com/plugins/servlet/oauth/authorize',
    'jira.example.com/plugins/servlet/oauth/authorize',
    null
  ])('reports the address %s and closes the popup', (url) => {
    connectToJiraServer(url)
    expect(mutationProps.onError).toHaveBeenCalledWith(
      new Error('Unable to start the Jira Server authorization')
    )
    expect(popup.close).toHaveBeenCalled()
    expect(popup.location.href).toBe('')
  })
})
