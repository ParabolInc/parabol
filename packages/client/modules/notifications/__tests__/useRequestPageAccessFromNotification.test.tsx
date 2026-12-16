import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError, {type GraphQLErrorCode} from '../../../utils/relay/GraphQLServerError'
import useRequestPageAccessFromNotification from '../useRequestPageAccessFromNotification'

const mockExecute = jest.fn()
const mockSetNotificationStatus = jest.fn()
const mockEmit = jest.fn()
const mockAtmosphere = {eventEmitter: {emit: mockEmit}}
let mockSubmitting = false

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
  const [sendFromHook, isSendingFromHook] = useRequestPageAccessFromNotification(
    'notification1',
    'page:7'
  )
  sendRequest = sendFromHook
  isSending = isSendingFromHook
  return null
}

const serverRefusal = (code: GraphQLErrorCode) =>
  new GraphQLServerError([{name: 'GraphQLError', message: 'Refused', extensions: {code}}])

const send = async (note: string) => {
  await act(async () => sendRequest(note))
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

test('sends the note for view access and marks the mention clicked once it lands', async () => {
  const config = await send('  For the Q1 plan ')
  expect(mockExecute).toHaveBeenCalledTimes(1)
  expect(config.variables).toEqual({pageId: 'page:7', reason: 'For the Q1 plan', role: 'viewer'})
  expect(config.updater).toBeUndefined()
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  await act(async () => config.onCompleted({requestPageAccess: true}, null))
  expectNotificationClickedOnce()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('sends an empty note as it is', async () => {
  const config = await send('')
  expect(config.variables).toEqual({pageId: 'page:7', reason: '', role: 'viewer'})
})

test('a request the server already holds counts as sent', async () => {
  const {onError} = await send('')
  await act(async () => onError(serverRefusal('TOO_MANY_REQUESTS')))
  expectNotificationClickedOnce()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('a held request that arrives with the response counts as sent', async () => {
  const {onCompleted} = await send('')
  await act(async () =>
    onCompleted(null, [{message: 'Refused', extensions: {code: 'TOO_MANY_REQUESTS'}}])
  )
  expectNotificationClickedOnce()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('a refused request says so and is not marked clicked', async () => {
  const {onError} = await send('')
  await act(async () => onError(serverRefusal('FORBIDDEN')))
  expectTheRefusalSnack()
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('a refusal that arrives with the response reads the same way', async () => {
  const {onCompleted} = await send('')
  await act(async () => onCompleted(null, [{message: 'Refused', extensions: {code: 'FORBIDDEN'}}]))
  expectTheRefusalSnack()
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('a second send while one is out does nothing', async () => {
  mockSubmitting = true
  await act(async () => root.render(<RequestProbe />))
  expect(isSending).toBe(true)
  await act(async () => sendRequest('Again'))
  expect(mockExecute).not.toHaveBeenCalled()
})
