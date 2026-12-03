import {createHash} from 'crypto'
import fetchWithRetry from '../../../utils/fetchWithRetry'
import AtlassianServerManager from '../AtlassianServerManager'
import {downloadAndCacheImage, processJiraImages} from '../jiraImages'

const mockCheckExists = jest.fn()
const mockPutUserFile = jest.fn()

jest.mock('../../../appOrigin', () => ({__esModule: true, default: 'https://parabol.test'}))
jest.mock('../../../utils/fetchWithRetry', () => jest.fn())
jest.mock('../../../fileStorage/getFileStoreManager', () => ({
  __esModule: true,
  default: async () => ({checkExists: mockCheckExists, putUserFile: mockPutUserFile})
}))

const mockFetchWithRetry = jest.mocked(fetchWithRetry)
const manager = new AtlassianServerManager('token')

const IMAGE_URL = 'https://api.atlassian.com/ex/jira/cloud1/rest/api/3/attachment/content/1'
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>'

const makeResponse = (contentType: string, body: BodyInit) =>
  new Response(body, {headers: {'content-type': contentType}})

const getPartialPath = (imageUrl: string, ext: string) =>
  `Team/team1/assets/${createHash('sha256').update(imageUrl).digest('base64url')}.${ext}`

const getHostedUrl = (partialPath: string) => `https://parabol.test/assets/${partialPath}`

const downloadImage = () => downloadAndCacheImage(manager, IMAGE_URL, 'cloud1', 'team1')

beforeEach(() => {
  mockCheckExists.mockResolvedValue(false)
  mockPutUserFile.mockImplementation(async (_image: Buffer, partialPath: string) =>
    getHostedUrl(partialPath)
  )
})

test('an image is saved as it is', async () => {
  mockFetchWithRetry.mockResolvedValue(makeResponse('image/png', 'png'))
  const partialPath = getPartialPath(IMAGE_URL, 'png')
  expect(await downloadImage()).toBe(getHostedUrl(partialPath))
  expect(mockCheckExists).toHaveBeenCalledWith(partialPath)
  expect(mockPutUserFile).toHaveBeenCalledWith(Buffer.from('png'), partialPath)
})

test('an SVG is looked up and saved as an AVIF', async () => {
  mockFetchWithRetry.mockResolvedValue(makeResponse('image/svg+xml;charset=UTF-8', SVG))
  const partialPath = getPartialPath(IMAGE_URL, 'avif')
  expect(await downloadImage()).toBe(getHostedUrl(partialPath))
  expect(mockCheckExists).toHaveBeenCalledWith(partialPath)
  expect(mockPutUserFile).toHaveBeenCalledWith(expect.any(Buffer), partialPath)
  const [image] = mockPutUserFile.mock.calls[0]!
  expect(image.toString('latin1', 4, 12)).toBe('ftypavif')
})

test('an SVG that was already saved is not saved again', async () => {
  mockCheckExists.mockResolvedValue(true)
  mockFetchWithRetry.mockResolvedValue(makeResponse('image/svg+xml', SVG))
  expect(await downloadImage()).toBe(getHostedUrl(getPartialPath(IMAGE_URL, 'avif')))
  expect(mockPutUserFile).not.toHaveBeenCalled()
})

test('a response that is not an image is not saved', async () => {
  const response = makeResponse('text/html; charset=utf-8', '<p>Sign in</p>')
  const cancel = jest.spyOn(response.body!, 'cancel')
  mockFetchWithRetry.mockResolvedValue(response)
  expect(await downloadImage()).toBeNull()
  expect(cancel).toHaveBeenCalledTimes(1)
  expect(mockPutUserFile).not.toHaveBeenCalled()
})

test('an image over the size limit is not saved, and is only read up to the limit', async () => {
  let megabytesRead = 0
  const body = new ReadableStream<Uint8Array>({
    pull: (controller) => {
      controller.enqueue(new Uint8Array(1024 * 1024))
      megabytesRead++
      if (megabytesRead === 30) controller.close()
    }
  })
  mockFetchWithRetry.mockResolvedValue(makeResponse('image/png', body))
  expect(await downloadImage()).toBeNull()
  expect(megabytesRead).toBeLessThan(15)
  expect(mockPutUserFile).not.toHaveBeenCalled()
})

test("an SVG that can't be converted doesn't fail the rest of the description", async () => {
  const pngUrl = `${IMAGE_URL}0`
  mockFetchWithRetry.mockImplementation(async (url) =>
    url === pngUrl ? makeResponse('image/png', 'png') : makeResponse('image/svg+xml', 'not an SVG')
  )
  const description = `<img src="${IMAGE_URL}"><img src="${pngUrl}">`
  expect(await processJiraImages(manager, 'cloud1', 'team1', description)).toBe(
    `<img src="${IMAGE_URL}"><img src="${getHostedUrl(getPartialPath(pngUrl, 'png'))}">`
  )
  expect(mockPutUserFile).toHaveBeenCalledTimes(1)
})
