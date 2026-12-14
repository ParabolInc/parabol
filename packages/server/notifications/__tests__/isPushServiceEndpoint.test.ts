import isPushServiceEndpoint from '../isPushServiceEndpoint'

test.each([
  'https://fcm.googleapis.com/fcm/send/abc:def',
  'https://jmt17.google.com/fcm/send/abc:def',
  'https://updates.push.services.mozilla.com/wpush/v2/gAAAA',
  'https://wns2-by3p.notify.windows.com/w/?token=abc',
  'https://web.push.apple.com/QGuK2abc'
])('accepts the push service at %s', (endpoint) => {
  expect(isPushServiceEndpoint(endpoint)).toBe(true)
})

test.each([
  'http://fcm.googleapis.com/fcm/send/abc',
  'https://fcm.googleapis.com.attacker.example/fcm/send/abc',
  'https://attacker.example/fcm.googleapis.com',
  'https://user:secret@fcm.googleapis.com/fcm/send/abc',
  'https://fcm.googleapis.com:8443/fcm/send/abc',
  'https://169.254.169.254/latest/meta-data',
  'https://localhost/push',
  'https://push.services.mozilla.com.evil.example/x',
  'file:///etc/passwd',
  'not a url',
  `https://fcm.googleapis.com/${'a'.repeat(1000)}`
])('refuses %s', (endpoint) => {
  expect(isPushServiceEndpoint(endpoint)).toBe(false)
})
