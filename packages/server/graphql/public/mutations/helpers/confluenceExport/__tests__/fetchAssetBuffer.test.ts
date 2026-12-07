import {fetch} from '@whatwg-node/fetch'
import {CipherId} from '../../../../../../utils/CipherId'
import {fetchAssetBuffer} from '../fetchAssetBuffer'

jest.mock('../../../../../../dataloader/pageAccessByUserIdBatchFn', () => ({
  pageAccessByUserIdBatchFn: async () => ['viewer']
}))
jest.mock('../../../../../../fileStorage/getFileStoreManager', () => ({
  __esModule: true,
  default: async () => ({
    presignUrl: async (partialPath: string) => `https://files.test/${partialPath}`
  })
}))
jest.mock('@whatwg-node/fetch', () => ({
  ...jest.requireActual('@whatwg-node/fetch'),
  fetch: jest.fn()
}))

const mockFetch = jest.mocked(fetch)

test.each([
  {filename: 'data.xml', storedType: 'application/octet-stream', mimeType: 'application/xml'},
  {filename: 'data.unknown', storedType: 'text/plain', mimeType: 'text/plain'},
  {filename: 'data.unknown', storedType: '', mimeType: 'application/octet-stream'}
])('$filename stored as "$storedType" is exported as $mimeType', async (asset) => {
  const {filename, storedType, mimeType} = asset
  mockFetch.mockResolvedValue(
    new Response(new Uint8Array([1]), {headers: storedType ? {'Content-Type': storedType} : {}})
  )
  const srcUrl = `/assets/Page/${CipherId.encrypt(1)}/assets/${filename}`
  expect(await fetchAssetBuffer(srcUrl, 'user1', null)).toEqual({
    buffer: Buffer.from([1]),
    mimeType
  })
})
