import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import {putFileWithProgress} from '../putFileWithProgress'
import {UploadCanceledError} from '../UploadCanceledError'
import type {UploadProgressUpdate} from '../uploadProgressStore'
import {canUploadDirectly, type DirectUploadMutations, uploadUserFile} from '../uploadUserFile'

jest.mock('../putFileWithProgress', () => ({putFileWithProgress: jest.fn()}))

type MutationConfig = {
  variables: Record<string, unknown>
  onCompleted: (response: unknown, errors: unknown) => void
  onError: (error: Error) => void
}

const hostedUrl = 'https://parabol.test/assets/Page/1/assets/clip.mp4'
const graphQLUrl = 'https://parabol.test/assets/Page/1/assets/graphql.mp4'
const sessionUrl = 'https://storage.example.com/session'
const file = new File(['0123456789'], 'clip.mp4', {type: 'video/mp4'})
const putFile = jest.mocked(putFileWithProgress)

type CreateOutcome = 'created' | 'networkError' | 'refused' | 'unavailable'

const createUpload = jest.fn()
const finishUpload = jest.fn()
const directUpload = {createUpload, finishUpload} as unknown as DirectUploadMutations

const notArrived = () =>
  new GraphQLServerError([
    {name: 'GraphQLError', message: 'The file has not arrived', extensions: {code: 'NOT_FOUND'}}
  ])

const mockServer = (createOutcome: CreateOutcome, arrived = true) => {
  finishUpload.mockImplementation(({onCompleted, onError}: MutationConfig) => {
    if (arrived) onCompleted({finishUserAssetUpload: {url: hostedUrl}}, null)
    else onError(notArrived())
  })
  createUpload.mockImplementation(({onCompleted, onError}: MutationConfig) => {
    if (createOutcome === 'created') {
      onCompleted(
        {
          createUserAssetUpload: {
            url: sessionUrl,
            headers: [{name: 'Content-Type', value: 'video/mp4'}],
            token: 'signed'
          }
        },
        null
      )
    } else if (createOutcome === 'networkError') {
      onError(new Error('Failed to fetch'))
    } else {
      const code = createOutcome === 'refused' ? 'TOO_MANY_REQUESTS' : 'SERVICE_UNAVAILABLE'
      const message = `create ${createOutcome}`
      onError(new GraphQLServerError([{name: 'GraphQLError', message, extensions: {code}}]))
    }
  })
}

const uploadWithGraphQL = jest.fn(async () => graphQLUrl)

const upload = (
  graphQLSizeLimit = 100,
  signal?: AbortSignal,
  onProgress?: (update: UploadProgressUpdate) => void
) =>
  uploadUserFile(
    directUpload,
    {file, pageId: 'page:1', graphQLSizeLimit, signal, onProgress},
    uploadWithGraphQL
  )

const stored = (status = 200) => ({ok: status >= 200 && status < 300, status})

beforeEach(() => {
  createUpload.mockReset()
  finishUpload.mockReset()
  uploadWithGraphQL.mockClear()
  putFile.mockReset()
})

test('a file goes straight to storage with the headers the server signed, then is finished', async () => {
  mockServer('created')
  putFile.mockResolvedValue(stored())
  expect(await upload()).toBe(hostedUrl)
  expect(createUpload.mock.calls[0]![0].variables).toEqual({
    pageId: 'page:1',
    name: 'clip.mp4',
    contentType: 'video/mp4',
    size: 10
  })
  expect(putFile).toHaveBeenCalledWith(
    expect.objectContaining({url: sessionUrl, headers: {'Content-Type': 'video/mp4'}, file})
  )
  expect(finishUpload.mock.calls[0]![0].variables).toEqual({token: 'signed'})
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('when the browser cannot reach the store, the upload is closed and a file within today’s cap goes through GraphQL', async () => {
  mockServer('created', false)
  putFile.mockRejectedValue(new TypeError('Failed to fetch'))
  expect(await upload()).toBe(graphQLUrl)
  expect(finishUpload.mock.calls[0]![0].variables).toEqual({token: 'signed'})
})

test('a file that reached the store though the browser saw no answer is finished, not sent again', async () => {
  mockServer('created')
  putFile.mockRejectedValue(new TypeError('Failed to fetch'))
  expect(await upload()).toBe(hostedUrl)
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('when the server cannot start an upload, a file within today’s cap goes through GraphQL', async () => {
  for (const outcome of ['networkError', 'unavailable'] as const) {
    mockServer(outcome)
    uploadWithGraphQL.mockClear()
    expect(await upload()).toBe(graphQLUrl)
    expect(putFile).not.toHaveBeenCalled()
    expect(uploadWithGraphQL).toHaveBeenCalledTimes(1)
  }
})

test('a file over today’s cap that cannot go straight to storage gets a clear error', async () => {
  mockServer('created', false)
  putFile.mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(upload(5)).rejects.toThrow(
    "The upload didn't finish. Check your connection, or try a file up to 0.000005 MB"
  )
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('a refusal from the server or the store is shown, not retried through GraphQL', async () => {
  mockServer('refused')
  await expect(upload()).rejects.toThrow('create refused')
  mockServer('created', false)
  putFile.mockResolvedValue(stored(403))
  await expect(upload()).rejects.toThrow('The upload failed (403). Please try again')
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('the file’s progress is passed on as it is sent, and the upload is finishing only once the store accepts it', async () => {
  mockServer('created')
  putFile.mockImplementation(async ({onProgress}) => {
    onProgress?.(4, 10)
    onProgress?.(10, 10)
    return stored()
  })
  const progressUpdates: UploadProgressUpdate[] = []
  expect(await upload(100, undefined, (update) => progressUpdates.push(update))).toBe(hostedUrl)
  expect(progressUpdates).toEqual([
    {phase: 'sending', loaded: 4, total: 10},
    {phase: 'sending', loaded: 10, total: 10},
    {phase: 'finishing'}
  ])
})

const putUntilAborted = () =>
  putFile.mockImplementation(
    ({signal}) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new UploadCanceledError()))
      })
  )

test('a canceled upload stops sending, is finished once to free the hold, and never falls back to GraphQL', async () => {
  mockServer('created', false)
  putUntilAborted()
  const uploadAbort = new AbortController()
  const canceledUpload = upload(100, uploadAbort.signal)
  await new Promise((resolve) => setTimeout(resolve))
  uploadAbort.abort()
  await expect(canceledUpload).rejects.toBeInstanceOf(UploadCanceledError)
  expect(finishUpload).toHaveBeenCalledTimes(1)
  expect(finishUpload.mock.calls[0]![0].variables).toEqual({token: 'signed'})
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('an upload canceled while the server is starting it is freed when the server answers, and never sent', async () => {
  mockServer('created', false)
  const uploadAbort = new AbortController()
  const startedCreate = createUpload.getMockImplementation()!
  createUpload.mockImplementation((config: MutationConfig) => {
    uploadAbort.abort()
    startedCreate(config)
  })
  await expect(upload(100, uploadAbort.signal)).rejects.toBeInstanceOf(UploadCanceledError)
  expect(putFile).not.toHaveBeenCalled()
  expect(finishUpload).toHaveBeenCalledTimes(1)
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('an upload canceled while the server cannot start it does not fall back to GraphQL', async () => {
  mockServer('unavailable')
  const uploadAbort = new AbortController()
  uploadAbort.abort()
  await expect(upload(100, uploadAbort.signal)).rejects.toBeInstanceOf(UploadCanceledError)
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

const conflict = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'The file is still uploading. Please try again',
      extensions: {code: 'CONFLICT'}
    }
  ])

test('a canceled upload the store still holds open is finished again until its hold is freed', async () => {
  jest.useFakeTimers()
  mockServer('created')
  const finishErrors = [conflict(), conflict(), notArrived()]
  finishUpload.mockImplementation(({onError}: MutationConfig) => onError(finishErrors.shift()!))
  putUntilAborted()
  const uploadAbort = new AbortController()
  const canceledUpload = upload(100, uploadAbort.signal)
  const canceled = expect(canceledUpload).rejects.toBeInstanceOf(UploadCanceledError)
  await jest.advanceTimersByTimeAsync(0)
  uploadAbort.abort()
  await jest.advanceTimersByTimeAsync(499)
  expect(finishUpload).toHaveBeenCalledTimes(1)
  await jest.advanceTimersByTimeAsync(1)
  expect(finishUpload).toHaveBeenCalledTimes(2)
  await jest.advanceTimersByTimeAsync(1500)
  await canceled
  expect(finishUpload).toHaveBeenCalledTimes(3)
  jest.useRealTimers()
})

test('a canceled upload gives up quietly when the store stays busy', async () => {
  jest.useFakeTimers()
  mockServer('created')
  finishUpload.mockImplementation(({onError}: MutationConfig) => onError(conflict()))
  putUntilAborted()
  const uploadAbort = new AbortController()
  const canceled = expect(upload(100, uploadAbort.signal)).rejects.toBeInstanceOf(
    UploadCanceledError
  )
  await jest.advanceTimersByTimeAsync(0)
  uploadAbort.abort()
  await jest.advanceTimersByTimeAsync(5000)
  await canceled
  expect(finishUpload).toHaveBeenCalledTimes(4)
  jest.useRealTimers()
})

test('an upload canceled after the store took the file is finished once, then reported as canceled', async () => {
  mockServer('created')
  const uploadAbort = new AbortController()
  putFile.mockImplementation(async () => {
    uploadAbort.abort()
    return stored()
  })
  await expect(upload(100, uploadAbort.signal)).rejects.toBeInstanceOf(UploadCanceledError)
  expect(finishUpload).toHaveBeenCalledTimes(1)
})

test('an upload canceled while a refused file is being closed is reported as canceled, not refused', async () => {
  mockServer('created', false)
  const uploadAbort = new AbortController()
  putFile.mockResolvedValue(stored(403))
  finishUpload.mockImplementation(({onError}: MutationConfig) => {
    uploadAbort.abort()
    onError(notArrived())
  })
  await expect(upload(100, uploadAbort.signal)).rejects.toBeInstanceOf(UploadCanceledError)
})

test('an upload canceled while checking whether a lost file arrived never falls back to GraphQL', async () => {
  mockServer('created', false)
  const uploadAbort = new AbortController()
  putFile.mockRejectedValue(new TypeError('Failed to fetch'))
  finishUpload.mockImplementation(({onError}: MutationConfig) => {
    uploadAbort.abort()
    onError(notArrived())
  })
  await expect(upload(100, uploadAbort.signal)).rejects.toBeInstanceOf(UploadCanceledError)
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('only a typed, non-image file goes straight to storage', () => {
  const video = new File(['x'], 'clip.mp4', {type: 'video/mp4'})
  expect(canUploadDirectly(video, 'file')).toBe(true)
  expect(canUploadDirectly(new File(['x'], 'a.png', {type: 'image/png'}), 'file')).toBe(false)
  expect(canUploadDirectly(new File(['x'], 'a.har', {type: ''}), 'file')).toBe(false)
  expect(canUploadDirectly(video, 'image')).toBe(false)
})
