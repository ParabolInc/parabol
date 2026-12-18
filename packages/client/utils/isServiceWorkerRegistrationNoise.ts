// The browser refuses a worker to a document it is discarding, such as a sign-in popup its opener just closed,
// and to a site whose data the user blocks. The page works without one
const REFUSED_REGISTRATION_ERRORS = ['InvalidStateError', 'NotSupportedError']

// Older browsers' DOMException isn't an Error, so the name is read off any object
const isRefusal = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  REFUSED_REGISTRATION_ERRORS.includes(String(error.name))

// The browser never got the script, like a load cut off by a dropped connection; the next load registers it. A
// script the server answers badly, like a 404, names the status instead and is still reported
const isScriptFetchFailure = (error: unknown) =>
  error instanceof TypeError && error.message.includes('error occurred when fetching the script')

const isServiceWorkerRegistrationNoise = (error: unknown) =>
  isRefusal(error) || isScriptFetchFailure(error)

export default isServiceWorkerRegistrationNoise
