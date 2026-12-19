import '../extensions/__tests__/installHappyDom'
import './mockWebSocket'
import {type HocuspocusProvider, WebSocketStatus} from '@hocuspocus/provider'
import EventEmitter from 'eventemitter3'
import Atmosphere from '../../Atmosphere'
import {providerManager} from '../providerManager'

jest.mock('../../Atmosphere', () => ({
  __esModule: true,
  default: {closeHandlers: new Set(), current: null}
}))

const emit = (target: object, event: string, payload?: unknown) =>
  (target as {emit: (event: string, payload?: unknown) => void}).emit(event, payload)
const closeWith = (provider: HocuspocusProvider, reason: string) =>
  emit(provider, 'close', {event: {code: 1000, reason}})

beforeEach(() => {
  jest.useFakeTimers()
  Atmosphere.current = {authObj: null, eventEmitter: new EventEmitter()} as Atmosphere
})

afterEach(async () => {
  await providerManager.close()
  jest.useRealTimers()
})

test.each([
  ['page:7', 'AccessChanged', WebSocketStatus.Connected, 1],
  ['page:7', 'AccessChanged', WebSocketStatus.Disconnected, 0],
  ['meeting:3', 'AccessChanged', WebSocketStatus.Connected, 0],
  ['page:7', 'Server closed the connection', WebSocketStatus.Connected, 0]
] as const)('reauthenticates %s on %s when %s', async (name, reason, status, times) => {
  const provider = providerManager.get(name)
  providerManager.getSocket().status = status
  const sendToken = jest.spyOn(provider, 'sendToken').mockResolvedValue()
  const startSync = jest.spyOn(provider, 'startSync')
  closeWith(provider, reason)
  await Promise.resolve()
  expect(sendToken).toHaveBeenCalledTimes(times)
  expect(startSync).toHaveBeenCalledTimes(times)
  expect(provider.isAttached).toBe(true)
})

test('a denied doc leaves the shared socket silently and skips ordinary reconnects', () => {
  const denied = providerManager.register('page:7')
  const other = providerManager.register('page:8')
  const socket = providerManager.getSocket()
  const send = jest.spyOn(socket, 'send')
  denied.permissionDeniedHandler('Unauthorized')
  expect(send).not.toHaveBeenCalled()
  expect(socket.configuration.providerMap.size).toBe(1)
  expect(socket.shouldConnect).toBe(true)
  emit(socket, 'open', new Event('open'))
  expect(denied.isAttached).toBe(false)
  expect(other.isAttached).toBe(true)
})

test('the last denial stops the socket until the page is granted again', () => {
  const provider = providerManager.register('page:7')
  const socket = providerManager.getSocket()
  provider.permissionDeniedHandler('Unauthorized')
  expect(socket.shouldConnect).toBe(false)
  expect(providerManager.getAuthenticationFailure('page:7')).toBe('Unauthorized')
  providerManager.reauthenticate('page:7')
  expect(socket.shouldConnect).toBe(true)
  expect(provider.isAttached).toBe(true)
  expect(providerManager.getAuthenticationFailure('page:7')).toBeUndefined()
})

test('the last doc to leave closes the socket, and the next doc opens a new one', async () => {
  providerManager.register('page:7')
  const socket = providerManager.getSocket()
  await jest.advanceTimersByTimeAsync(0)
  const idleWebSocket = socket.webSocket!
  providerManager.unregister('page:7', 0)
  jest.advanceTimersByTime(0)
  expect(socket.shouldConnect).toBe(false)
  expect(idleWebSocket.close).toHaveBeenCalled()
  emit(socket, 'close', {event: {code: 1000, reason: ''}})
  expect(socket.webSocket).toBeNull()
  providerManager.register('page:8')
  await jest.advanceTimersByTimeAsync(0)
  expect(socket.shouldConnect).toBe(true)
  expect(socket.webSocket).not.toBeNull()
  expect(socket.webSocket).not.toBe(idleWebSocket)
})

test.each([
  ['page:7', false, true],
  ['page:7', true, false],
  ['meeting:3', false, false]
] as const)('reopening %s with nested=%s retries only a routed page', (name, nested, retries) => {
  const doc = providerManager.register(name, {nested})
  doc.permissionDeniedHandler('Unauthorized')
  providerManager.unregister(name)
  expect(providerManager.register(name, {nested})).toBe(doc)
  expect(doc.isAttached).toBe(retries)
})

const signIn = (sub: string | null) => {
  const atmosphere = Atmosphere.current!
  Object.assign(atmosphere, {authObj: sub ? {sub} : null})
  atmosphere.eventEmitter.emit('authChanged')
}

test('sign-in wakes an idle socket with the docs it denied', () => {
  const page = providerManager.register('page:7')
  const meeting = providerManager.register('meeting:3')
  page.permissionDeniedHandler('Unauthorized')
  meeting.permissionDeniedHandler('Unauthorized')
  signIn('user1')
  expect(page.isAttached).toBe(true)
  expect(meeting.isAttached).toBe(true)
})

test('an account switch retries denied docs only on the next socket', async () => {
  signIn('user1')
  const page = providerManager.register('page:7')
  providerManager.register('page:8')
  page.permissionDeniedHandler('Unauthorized')
  const socket = providerManager.getSocket()
  await jest.advanceTimersByTimeAsync(0)
  const close = socket.webSocket!.close
  signIn('user1')
  expect(close).not.toHaveBeenCalled()
  signIn('user2')
  expect(close).toHaveBeenCalledTimes(1)
  expect(page.isAttached).toBe(false)
  emit(socket, 'open', new Event('open'))
  expect(page.isAttached).toBe(true)
  signIn(null)
  expect(close).toHaveBeenCalledTimes(1)
})

test('an already denied background write fails without waiting for a timeout', async () => {
  const doc = providerManager.register('page:7', {nested: true})
  doc.permissionDeniedHandler('Unauthorized')
  await expect(providerManager.openSynced('page:7', 1000)).resolves.toBeNull()
  expect(providerManager.providers['page:7']!.count).toBe(1)
})

test('a transient refusal leaves the page attached', () => {
  const page = providerManager.register('page:7')
  page.permissionDeniedHandler('TooManyRequests')
  expect(page.isAttached).toBe(true)
})

test('a background write opens the page as nested so a missing page never navigates away', () => {
  providerManager.openSynced('page:7', 1000)
  expect(providerManager.providers['page:7']!.isNestedOnly).toBe(true)
})
