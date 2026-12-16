import {Logger} from '../Logger'
import logLibraryWarnings from '../logLibraryWarnings'

test('library warnings go through Logger and other warnings print as before', () => {
  const originalWarn = console.warn
  const printWarning = jest.fn()
  console.warn = printWarning
  const loggerWarn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})
  logLibraryWarnings()
  const limitWarning =
    'Hocuspocus: closing connection abc: too many pending unauthenticated documents (maxPendingDocuments 500). Last requested document: "meeting:1".'
  const responseModeWarning =
    "responseMode: 'json' drops mid-call notifications. subscriptions/listen streams are always served over SSE regardless; other notifications emitted before a result are dropped."
  console.warn(limitWarning)
  console.warn(responseModeWarning)
  console.warn('something else', 1)
  expect(loggerWarn).toHaveBeenCalledWith(limitWarning)
  expect(loggerWarn).toHaveBeenCalledWith(responseModeWarning)
  expect(printWarning).toHaveBeenCalledTimes(1)
  expect(printWarning).toHaveBeenCalledWith('something else', 1)
  loggerWarn.mockRestore()
  console.warn = originalWarn
})

test('a library warning that Logger prints with console.warn is not rerouted again', () => {
  const originalWarn = console.warn
  const printWarning = jest.fn()
  console.warn = printWarning
  logLibraryWarnings()
  console.warn('Hocuspocus: closing connection abc: limit exceeded')
  expect(printWarning).toHaveBeenCalledTimes(1)
  console.warn = originalWarn
})
