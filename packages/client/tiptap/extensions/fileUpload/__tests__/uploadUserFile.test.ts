import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import {canUploadDirectly, type DirectUploadMutations, uploadUserFile} from '../uploadUserFile'

type MutationConfig = {
  variables: Record<string, unknown>
  onCompleted: (response: unknown, errors: unknown) => void
  onError: (error: Error) => void
}

const hostedUrl = 'https://parabol.test/assets/Page/1/assets/clip.mp4'
const graphQLUrl = 'https://parabol.test/assets/Page/1/assets/graphql.mp4'
const sessionUrl = 'https://storage.example.com/session'
const file = new File(['0123456789'], 'clip.mp4', {type: 'video/mp4'})
const fetchMock = jest.fn()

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

const upload = (graphQLSizeLimit = 100) =>
  uploadUserFile(directUpload, {file, pageId: 'page:1', graphQLSizeLimit}, uploadWithGraphQL)

beforeEach(() => {
  createUpload.mockReset()
  finishUpload.mockReset()
  uploadWithGraphQL.mockClear()
  fetchMock.mockReset()
  global.fetch = fetchMock
})

test('a file goes straight to storage with the headers the server signed, then is finished', async () => {
  mockServer('created')
  fetchMock.mockResolvedValue(new Response(null, {status: 200}))
  expect(await upload()).toBe(hostedUrl)
  expect(createUpload.mock.calls[0]![0].variables).toEqual({
    pageId: 'page:1',
    name: 'clip.mp4',
    contentType: 'video/mp4',
    size: 10
  })
  expect(fetchMock).toHaveBeenCalledWith(sessionUrl, {
    method: 'PUT',
    headers: {'Content-Type': 'video/mp4'},
    body: file
  })
  expect(finishUpload.mock.calls[0]![0].variables).toEqual({token: 'signed'})
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('when the browser cannot reach the store, the upload is closed and a file within today’s cap goes through GraphQL', async () => {
  mockServer('created', false)
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  expect(await upload()).toBe(graphQLUrl)
  expect(finishUpload.mock.calls[0]![0].variables).toEqual({token: 'signed'})
})

test('a file that reached the store though the browser saw no answer is finished, not sent again', async () => {
  mockServer('created')
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  expect(await upload()).toBe(hostedUrl)
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('when the server cannot start an upload, a file within today’s cap goes through GraphQL', async () => {
  for (const outcome of ['networkError', 'unavailable'] as const) {
    mockServer(outcome)
    uploadWithGraphQL.mockClear()
    expect(await upload()).toBe(graphQLUrl)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(uploadWithGraphQL).toHaveBeenCalledTimes(1)
  }
})

test('a file over today’s cap that cannot go straight to storage gets a clear error', async () => {
  mockServer('created', false)
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(upload(5)).rejects.toThrow(
    "The upload didn't finish. Check your connection, or try a file up to 0.000005 MB"
  )
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('a refusal from the server or the store is shown, not retried through GraphQL', async () => {
  mockServer('refused')
  await expect(upload()).rejects.toThrow('create refused')
  mockServer('created', false)
  fetchMock.mockResolvedValue(new Response(null, {status: 403}))
  await expect(upload()).rejects.toThrow('The upload failed (403). Please try again')
  expect(uploadWithGraphQL).not.toHaveBeenCalled()
})

test('only a typed, non-image file goes straight to storage', () => {
  const video = new File(['x'], 'clip.mp4', {type: 'video/mp4'})
  expect(canUploadDirectly(video, 'file')).toBe(true)
  expect(canUploadDirectly(new File(['x'], 'a.png', {type: 'image/png'}), 'file')).toBe(false)
  expect(canUploadDirectly(new File(['x'], 'a.har', {type: ''}), 'file')).toBe(false)
  expect(canUploadDirectly(video, 'image')).toBe(false)
})
