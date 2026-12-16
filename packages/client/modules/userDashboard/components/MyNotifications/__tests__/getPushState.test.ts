import getPushState from '../getPushState'

const browserEndpoint = 'https://fcm.googleapis.com/fcm/send/this-browser'
const push = {
  isSupported: true,
  permission: 'granted' as NotificationPermission,
  browserEndpoint,
  savedEndpoints: [browserEndpoint]
}

test('a browser that is allowed, subscribed and known to the server is on', () => {
  expect(getPushState(push)).toBe('on')
})

test('a subscription the server does not hold counts for nothing', () => {
  expect(
    getPushState({...push, savedEndpoints: ['https://fcm.googleapis.com/fcm/send/other']})
  ).toBe('off')
})

test('a browser without a subscription, or not yet asked, is off', () => {
  expect(getPushState({...push, browserEndpoint: null})).toBe('off')
  expect(getPushState({...push, permission: 'default'})).toBe('off')
})

test('a browser that blocked notifications says so even if it was subscribed before', () => {
  expect(getPushState({...push, permission: 'denied'})).toBe('blocked')
})

test('nothing is offered until the browser has said whether it is subscribed', () => {
  expect(getPushState({...push, browserEndpoint: undefined})).toBe('checking')
})

test('a browser or server that cannot do push offers nothing', () => {
  expect(getPushState({...push, isSupported: false})).toBe('unsupported')
})
