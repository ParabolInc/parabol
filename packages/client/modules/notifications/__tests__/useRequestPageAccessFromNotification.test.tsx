import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError, {type GraphQLErrorCode} from '../../../utils/relay/GraphQLServerError'
import useRequestPageAccessFromNotification from '../useRequestPageAccessFromNotification'

const mockExecute = jest.fn()
const mockSetNotificationStatus = jest.fn()
const mockEmit = jest.fn()
const mockFetchQuery = jest.fn()
const mockAtmosphere = {eventEmitter: {emit: mockEmit}}
let mockSubmitting = false

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../__generated__/useRequestPageAccessFromNotificationQuery.graphql')
      .default
}))
jest.mock('../../../mutations/useRequestPageAccessMutation', () => ({
  useRequestPageAccessMutation: () => [mockExecute, mockSubmitting]
}))
jest.mock('../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('relay-runtime', () => ({
  ...jest.requireActual('relay-runtime'),
  fetchQuery: (...args: unknown[]) => mockFetchQuery(...args)
}))

let root: Root
let container: HTMLElement
let sendRequest: ReturnType<typeof useRequestPageAccessFromNotification>[0]
let isSending: boolean

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockExecute.mockReset()
  mockSetNotificationStatus.mockReset()
  mockEmit.mockReset()
  mockFetchQuery.mockReset()
  mockSubmitting = false
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => root.render(<RequestProbe />))
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const RequestProbe = () => {
  const [send, sending] = useRequestPageAccessFromNotification('notification1', 'page:7')
  sendRequest = send
  isSending = sending
  return null
}

const serverRefusal = (code: GraphQLErrorCode) =>
  new GraphQLServerError([{name: 'GraphQLError', message: 'Refused', extensions: {code}}])

const readOfPageRequestedAt = (viewerAccessRequestedAt: string | null) => ({
  viewer: {notification: {page: {id: 'page:7', viewerAccessRequestedAt}}}
})

const confirmationReadReturning = (data: object) =>
  mockFetchQuery.mockReturnValue({toPromise: () => Promise.resolve(data)})

const send = async (note: string, onRefused: () => void = jest.fn()) => {
  await act(async () => sendRequest(note, onRefused))
  const [config] = mockExecute.mock.calls.at(-1)!
  return config
}

const expectTheRefusalSnack = () =>
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'requestPageAccessFromNotification',
    message: 'Couldn’t request access. Try again.',
    autoDismiss: 10
  })

const expectNotificationClickedOnce = () => {
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', status: 'CLICKED'}
  })
}

test('sends the note for view access and records it', async () => {
  const onRefused = jest.fn()
  const config = await send('  For the Q1 plan ', onRefused)
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(config.variables).toEqual({pageId: 'page:7', reason: 'For the Q1 plan', role: 'viewer'})
  const setValue = jest.fn()
  config.updater({get: (recordId: string) => (recordId === 'page:7' ? {setValue} : null)})
  expect(setValue).toHaveBeenCalledWith(
    expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    'viewerAccessRequestedAt'
  )
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  await act(async () => config.onCompleted({requestPageAccess: true}, null))
  expectNotificationClickedOnce()
  expect(mockEmit).not.toHaveBeenCalled()
  expect(onRefused).not.toHaveBeenCalled()
  expect(mockFetchQuery).not.toHaveBeenCalled()
})

test('sends an empty note as it is', async () => {
  const config = await send('')
  expect(config.variables).toEqual({pageId: 'page:7', reason: '', role: 'viewer'})
})

test('a request the server already holds counts as sent', async () => {
  confirmationReadReturning(readOfPageRequestedAt('2026-12-07T09:00:00'))
  const onRefused = jest.fn()
  const {onError} = await send('', onRefused)
  await act(async () => onError(serverRefusal('TOO_MANY_REQUESTS')))
  expect(mockFetchQuery).toHaveBeenCalledWith(
    mockAtmosphere,
    expect.objectContaining({
      params: expect.objectContaining({name: 'useRequestPageAccessFromNotificationQuery'})
    }),
    {notificationId: 'notification1'},
    {fetchPolicy: 'network-only'}
  )
  expectNotificationClickedOnce()
  expect(mockEmit).not.toHaveBeenCalled()
  expect(onRefused).not.toHaveBeenCalled()
})

test('a rate-limit refusal is not a sent request', async () => {
  confirmationReadReturning(readOfPageRequestedAt(null))
  const onRefused = jest.fn()
  const {onError} = await send('', onRefused)
  await act(async () => onError(serverRefusal('TOO_MANY_REQUESTS')))
  expectTheRefusalSnack()
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('a failed confirmation reads as refused', async () => {
  mockFetchQuery.mockReturnValue({toPromise: () => Promise.reject(new Error('Offline'))})
  const onRefused = jest.fn()
  const {onError} = await send('', onRefused)
  await act(async () => onError(serverRefusal('TOO_MANY_REQUESTS')))
  expectTheRefusalSnack()
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  expect(isSending).toBe(false)
})

test('a refused request says so and keeps the form', async () => {
  const onRefused = jest.fn()
  const {onError} = await send('', onRefused)
  await act(async () => onError(serverRefusal('FORBIDDEN')))
  expectTheRefusalSnack()
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockFetchQuery).not.toHaveBeenCalled()
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('a refusal that arrives with the response reads the same way', async () => {
  const onRefused = jest.fn()
  const {onCompleted} = await send('', onRefused)
  await act(async () => onCompleted(null, [{message: 'Refused', extensions: {code: 'FORBIDDEN'}}]))
  expectTheRefusalSnack()
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockFetchQuery).not.toHaveBeenCalled()
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('a second send while one is out does nothing', async () => {
  mockSubmitting = true
  await act(async () => root.render(<RequestProbe />))
  expect(isSending).toBe(true)
  await act(async () => sendRequest('Again', jest.fn()))
  expect(mockExecute).not.toHaveBeenCalled()
})

test('a second send while confirming does nothing', async () => {
  let answerConfirmation: (data: object) => void = () => {}
  mockFetchQuery.mockReturnValue({
    toPromise: () => new Promise((resolve) => (answerConfirmation = resolve))
  })
  const {onError} = await send('')
  await act(async () => onError(serverRefusal('TOO_MANY_REQUESTS')))
  expect(isSending).toBe(true)
  await act(async () => sendRequest('Again', jest.fn()))
  expect(mockExecute).toHaveBeenCalledTimes(1)
  await act(async () => answerConfirmation(readOfPageRequestedAt('2026-12-07T09:00:00')))
  expect(isSending).toBe(false)
  expectNotificationClickedOnce()
})
