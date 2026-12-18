import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {MotionGlobalConfig} from 'motion/react'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import uploadCommentAttachmentFiles from '../../../../tiptap/extensions/attachments/uploadCommentAttachmentFiles'
import {forgetUpload} from '../../../../tiptap/extensions/fileUpload/uploadRegistry'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import NewSupportThreadDialog from '../NewSupportThreadDialog'

MotionGlobalConfig.skipAnimations = true

const mockNavigate = jest.fn()
const mockEmit = jest.fn()
let mockAtmosphere: Environment | undefined

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))

const newThreadId = 'supportThread:new'
const acme = {id: 'org1', name: 'Acme', activeDomain: 'acme.co', approvedDomains: []}
const acmePreview = (billingLeaders: [userId: string, preferredName: string][]) => ({
  viewer: {
    id: 'viewer',
    organization: {
      id: 'org1',
      name: 'Acme',
      tier: 'starter',
      billingTier: 'starter',
      billingLeaders: billingLeaders.map(([userId, preferredName]) => ({
        id: `orgUser:${userId}`,
        user: {id: userId, preferredName}
      }))
    }
  }
})
const createdThread = {
  createSupportThread: {
    thread: {
      id: newThreadId,
      subject: 'Hello',
      status: 'open',
      threadStatus: 'open',
      isStaffStarted: true,
      lastMessageAt: '2026-11-30T14:40:00.000Z',
      resolvedAt: null,
      resolvedBy: null,
      unreadCount: 0,
      isStaffOnline: true,
      organization: {
        id: 'org1',
        name: 'Acme',
        picture: null,
        tier: 'starter',
        billingTier: 'starter'
      },
      startedBy: {name: 'Maya'},
      lastMessage: {
        id: 'message',
        author: {name: 'Maya', isStaff: true},
        plaintextContent: 'Hello'
      },
      members: [],
      typingAuthors: [],
      messages: []
    },
    user: {
      id: 'viewer',
      unreadNotificationCount: 0,
      supportInbox: {openCount: 1, waitingOnUsCount: 0}
    }
  }
}

let root: Root
let container: HTMLElement
let uploadReplies: Array<(response: GraphQLResponse) => void> = []
let blobUrlCount = 0
let createdBlobUrls: string[] = []

beforeEach(() => {
  uploadReplies = []
  createdBlobUrls = []
  jest.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    const blobUrl = `blob:https://parabol.test/new-support-thread-${++blobUrlCount}`
    createdBlobUrls.push(blobUrl)
    return blobUrl
  })
  jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  jest.useFakeTimers({doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate']})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  createdBlobUrls.forEach(forgetUpload)
  jest.useRealTimers()
  jest.restoreAllMocks()
  jest.clearAllMocks()
})

const getAcmeSearchResponse = (snippets: string[] = [], organization = acme): GraphQLResponse => ({
  data: {
    viewer: {
      id: 'viewer',
      search: {edges: [{snippets, node: {__typename: 'Organization', ...organization}}]}
    }
  }
})

const renderDialog = (
  billingLeaders: [userId: string, preferredName: string][],
  sendResults: Array<() => GraphQLResponse>,
  getSearchResponse: () => GraphQLResponse = getAcmeSearchResponse
) => {
  const fetchFn = jest.fn(async ({name}: RequestParameters, _variables: Variables) => {
    if (name === 'NewSupportThreadOrgSearchQuery') return getSearchResponse()
    if (name === 'NewSupportThreadOrgPreviewQuery') return {data: acmePreview(billingLeaders)}
    if (name === 'useUploadUserAssetMutation') {
      return new Promise<GraphQLResponse>((resolve) => uploadReplies.push(resolve))
    }
    return sendResults.shift()!()
  })
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  mockAtmosphere = Object.assign(environment, {retries: new Set(), eventEmitter: {emit: mockEmit}})
  const onClose = jest.fn()
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <NewSupportThreadDialog
            isOpen
            onClose={onClose}
            viewerId='viewer'
            highestTier='starter'
          />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  return {fetchFn, onClose}
}

const settle = () => act(async () => {})
const settleUntil = async (isDone: () => boolean) => {
  for (let tick = 0; tick < 50 && !isDone(); tick++) {
    await act(() => new Promise((resolve) => setImmediate(resolve)))
  }
}
const findButton = (label: string) =>
  Array.from(document.body.querySelectorAll('button')).find(
    ({textContent}) => textContent === label
  )!
const searchFor = async (text: string) => {
  const searchBox = document.body.querySelector('input[type="search"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(happyWindow.HTMLInputElement.prototype, 'value')!.set!.call(
      searchBox,
      text
    )
    searchBox.dispatchEvent(new Event('input', {bubbles: true}))
  })
  await act(async () => jest.advanceTimersByTime(500))
  await settle()
}
const pickAcme = async () => {
  await act(async () => findButton('Acmeacme.co · org1').click())
  await settle()
}
const editor = () =>
  (document.body.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}).editor

test('Send waits for a billing leader and a message, keeps the text when it fails, and opens the sent thread', async () => {
  const {fetchFn, onClose} = renderDialog(
    [
      ['ana', 'Ana'],
      ['viewer', 'Maya'],
      ['bo', 'Bo']
    ],
    [
      () => {
        throw new Error('Slow down')
      },
      () => ({data: createdThread})
    ]
  )
  expect(findButton('Send').disabled).toBe(true)
  await searchFor('acme')
  await pickAcme()
  expect(document.body.textContent).toContain('Goes to every billing leader: Ana and Bo')
  expect(document.body.textContent).not.toContain('Maya')
  const tierTags = Array.from(document.body.querySelectorAll('div')).filter(
    ({textContent}) => textContent === 'Starter'
  )
  expect(tierTags).toHaveLength(1)
  expect(findButton('Send').disabled).toBe(true)
  expect(document.body.querySelector('.ProseMirror')!.getAttribute('aria-label')).toBe('Message')

  act(() => editor().commands.insertContent('Hello'))
  expect(findButton('Send').disabled).toBe(false)
  await act(async () => findButton('Send').click())
  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Slow down'})
  )
  expect(editor().getText()).toBe('Hello')
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => findButton('Send').click())
  expect(fetchFn.mock.calls.at(-1)![1]).toEqual({
    orgId: 'org1',
    content: expect.stringContaining('Hello'),
    isStaffStarted: true
  })
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(mockNavigate).toHaveBeenCalledWith({
    to: '/admin/support/$threadId',
    params: {threadId: newThreadId},
    search: true
  })
})

test('an organization whose only billing leader is the viewer, or a changed search, leaves nothing to send to', async () => {
  renderDialog([['viewer', 'Maya']], [])
  await searchFor('acme')
  await pickAcme()
  act(() => editor().commands.insertContent('Hello'))
  expect(document.body.textContent).toContain('Acme has no billing leaders to write to.')
  expect(findButton('Send').disabled).toBe(true)

  await searchFor('acme co')
  expect(document.body.textContent).not.toContain('Acme has no billing leaders to write to.')
  expect(findButton('Acmeacme.co · org1').getAttribute('aria-pressed')).toBe('false')
  expect(findButton('Send').disabled).toBe(true)
})

test('a rate-limited search shows the server’s message in place of the results', async () => {
  const message = 'Too Many Requests. Contact support to increase rate limit'
  renderDialog([], [], () => {
    throw new GraphQLServerError([
      {name: 'GraphQLError', message, extensions: {code: 'TOO_MANY_REQUESTS'}}
    ])
  })
  await searchFor('acme')
  expect(document.body.textContent).toContain(message)
  expect(document.body.querySelectorAll('button[aria-pressed]')).toHaveLength(0)
  expect(document.body.textContent).not.toContain('No organization matches')
})

test('a result found by its domain shows the domain that matched', async () => {
  renderDialog([], [], () =>
    getAcmeSearchResponse(['acme.io'], {...acme, activeDomain: 'acme.com'})
  )
  await searchFor('acme.io')
  expect(findButton('Acmeacme.io · org1')).toBeDefined()
  expect(document.body.textContent).not.toContain('acme.com')
})

test('the dialog offers Attach a file and no Add an image, and says what dropping does', async () => {
  renderDialog([['ana', 'Ana']], [])
  const attachFileButton = document.body.querySelector('button[aria-label="Attach a file"]')
  expect(attachFileButton).not.toBeNull()
  expect(document.body.querySelector('button[aria-label="Add an image"]')).toBeNull()
  const field = document.body.querySelector('.ProseMirror')!.parentElement!
  const dragEvent = new Event('dragenter', {bubbles: true, cancelable: true})
  Object.defineProperty(dragEvent, 'dataTransfer', {
    value: {types: ['Files'], items: [{kind: 'file', type: 'application/zip'}], files: []}
  })
  await act(async () => {
    field.dispatchEvent(dragEvent)
  })
  expect(document.body.textContent).toContain('Drop to attach')
  expect(document.body.textContent).toContain('Images up to 8 MB, other files up to 8 MB')
})

test('a file picked in the dialog uploads to the staff member’s own folder and shows the uploading hint', async () => {
  const {fetchFn} = renderDialog([['ana', 'Ana']], [])
  const input = document.body.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', {
    value: [new File(['zip'], 'logs.zip', {type: 'application/zip'})]
  })
  await act(async () => {
    input.dispatchEvent(new Event('change', {bubbles: true}))
  })
  await settleUntil(() => uploadReplies.length > 0)
  expect(document.body.querySelector('.ProseMirror')!.textContent).toContain('logs.zip')
  const uploadCalls = fetchFn.mock.calls.filter(([{name}]) => name === 'useUploadUserAssetMutation')
  expect(uploadCalls.map(([, variables]) => variables)).toEqual([
    expect.objectContaining({scope: 'User', scopeKey: 'viewer'})
  ])
  expect(document.body.textContent).toContain('Uploading 1 file · You can send now')
})

const pickFile = async (file: File) => {
  const input = document.body.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', {value: [file], configurable: true})
  const uploadCountBefore = uploadReplies.length
  await act(async () => {
    input.dispatchEvent(new Event('change', {bubbles: true}))
  })
  await settleUntil(() => uploadReplies.length > uploadCountBefore)
}
const replyToUpload = async (response: GraphQLResponse, isHandled: () => boolean) => {
  await act(async () => uploadReplies.shift()!(response))
  await settleUntil(isHandled)
}
const hostedLogsSrc = 'https://parabol.test/assets/User/viewer/assets/logs.zip'
const createCalls = (fetchFn: jest.Mock) =>
  fetchFn.mock.calls.filter(([{name}]) => name === 'useCreateSupportThreadMutation')
const failedLine = () => document.body.querySelector('[role="alert"]')
const failUpload = () =>
  replyToUpload(
    {errors: [{name: 'GraphQLError', message: 'Upload failed'}]},
    () => failedLine() !== null
  )
const logsZip = () => new File(['zip'], 'logs.zip', {type: 'application/zip'})

test('Send while a file uploads waits in place, then starts the thread with the file from the staff member’s folder', async () => {
  const {fetchFn, onClose} = renderDialog([['ana', 'Ana']], [() => ({data: createdThread})])
  await searchFor('acme')
  await pickAcme()
  act(() => editor().commands.insertContent('Your invoice'))
  await pickFile(logsZip())
  await act(async () => findButton('Send').click())
  await act(async () => findButton('Send').click())
  expect(findButton('Send').disabled).toBe(true)
  expect(editor().isEditable).toBe(false)
  expect(document.body.textContent).toContain('Starts when the file finishes uploading')
  expect(document.body.textContent).not.toContain('You can send now')
  expect(createCalls(fetchFn)).toHaveLength(0)
  await replyToUpload(
    {data: {uploadUserAsset: {url: hostedLogsSrc}}},
    () => onClose.mock.calls.length > 0
  )
  expect(createCalls(fetchFn)).toHaveLength(1)
  const sentContent = createCalls(fetchFn)[0]![1].content as string
  expect(sentContent).toContain(hostedLogsSrc)
  expect(sentContent).toContain('Your invoice')
  expect(sentContent).not.toContain('blob:')
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(mockNavigate).toHaveBeenCalledWith({
    to: '/admin/support/$threadId',
    params: {threadId: newThreadId},
    search: true
  })
  expect(editor().isEmpty).toBe(true)
  expect(editor().isEditable).toBe(true)
})

test('a failed upload in the dialog says so with Try again and Post without it, and Cancel still closes', async () => {
  const {fetchFn, onClose} = renderDialog([['ana', 'Ana']], [])
  await searchFor('acme')
  await pickAcme()
  act(() => editor().commands.insertContent('Your invoice'))
  await pickFile(logsZip())
  await act(async () => findButton('Send').click())
  await failUpload()
  expect(failedLine()!.textContent).toContain("Not posted: the file didn't upload")
  expect(findButton('Try again')).toBeDefined()
  expect(findButton('Post without it')).toBeDefined()
  expect(createCalls(fetchFn)).toHaveLength(0)
  expect(document.body.querySelector('.ProseMirror')!.textContent).toContain('logs.zip')
  expect(mockEmit).not.toHaveBeenCalledWith('addSnackbar', expect.anything())
  expect(findButton('Cancel').disabled).toBe(false)
  await act(async () => findButton('Cancel').click())
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(failedLine()).toBeNull()
  expect(editor().isEditable).toBe(true)
  expect(editor().getText()).toContain('Your invoice')
  expect(createCalls(fetchFn)).toHaveLength(0)
})

test('a file that was the whole message offers Discard after a failed upload', async () => {
  const {fetchFn} = renderDialog([['ana', 'Ana']], [])
  await searchFor('acme')
  await pickAcme()
  await pickFile(logsZip())
  await act(async () => findButton('Send').click())
  await failUpload()
  expect(findButton('Discard')).toBeDefined()
  expect(findButton('Post without it')).toBeUndefined()
  await act(async () => findButton('Discard').click())
  expect(editor().isEmpty).toBe(true)
  expect(failedLine()).toBeNull()
  expect(createCalls(fetchFn)).toHaveLength(0)
})

test('Cancel while Try again is still uploading the file drops that file from the box and keeps the text', async () => {
  const {fetchFn, onClose} = renderDialog([['ana', 'Ana']], [])
  await searchFor('acme')
  await pickAcme()
  act(() => editor().commands.insertContent('Your invoice'))
  await pickFile(logsZip())
  await act(async () => findButton('Send').click())
  await failUpload()
  await act(async () => findButton('Try again').click())
  await settleUntil(() => uploadReplies.length > 0)
  expect(uploadReplies).toHaveLength(1)
  await act(async () => findButton('Cancel').click())
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(editor().isEditable).toBe(true)
  expect(editor().getText()).toContain('Your invoice')
  expect(JSON.stringify(editor().getJSON())).not.toContain('fileBlock')
  await replyToUpload({data: {uploadUserAsset: {url: hostedLogsSrc}}}, () => false)
  expect(JSON.stringify(editor().getJSON())).not.toContain('fileBlock')
  expect(createCalls(fetchFn)).toHaveLength(0)
})

test('the organization can’t be changed while Send waits for a file to land in the box', async () => {
  renderDialog([['ana', 'Ana']], [])
  await searchFor('acme')
  await pickAcme()
  act(() => editor().commands.insertContent('Your invoice'))
  editor().storage.fileUpload.onUpload = () => new Promise<void>(() => {})
  act(() => {
    uploadCommentAttachmentFiles(editor(), [logsZip()], true)
  })
  const orgFieldset = () =>
    document.body.querySelector('input[type="search"]')!.closest('fieldset')!
  expect(orgFieldset().disabled).toBe(false)
  await act(async () => findButton('Send').click())
  expect(findButton('Send').disabled).toBe(true)
  expect(orgFieldset().disabled).toBe(true)
})
