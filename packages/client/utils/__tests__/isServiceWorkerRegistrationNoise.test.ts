import isServiceWorkerRegistrationNoise from '../isServiceWorkerRegistrationNoise'

const failToRegister = (reason: string) =>
  new TypeError(
    `Failed to register a ServiceWorker for scope ('https://action.parabol.co/') with script ('https://action.parabol.co/sw.js'): ${reason}`
  )

test('a script the browser never got, like a load cut off by a dropped connection, is noise', () => {
  expect(
    isServiceWorkerRegistrationNoise(
      failToRegister('An unknown error occurred when fetching the script.')
    )
  ).toBe(true)
})

test('a script the server answered badly is still reported', () => {
  expect(
    isServiceWorkerRegistrationNoise(
      failToRegister('A bad HTTP response code (404) was received when fetching the script.')
    )
  ).toBe(false)
})

test.each(['InvalidStateError', 'NotSupportedError'])(
  'a browser refusing the worker with %s is noise, even when the exception is no Error',
  (name) => {
    expect(isServiceWorkerRegistrationNoise({name, message: 'refused'})).toBe(true)
  }
)
