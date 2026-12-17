import {putFileWithProgress} from '../putFileWithProgress'
import {UploadCanceledError} from '../UploadCanceledError'

class FakeXMLHttpRequest {
  static last: FakeXMLHttpRequest
  method = ''
  url = ''
  status = 0
  headers: Record<string, string> = {}
  body: unknown = null
  upload: {onprogress: ((event: Partial<ProgressEvent>) => void) | null} = {onprogress: null}
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  constructor() {
    FakeXMLHttpRequest.last = this
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }
  send(body: unknown) {
    this.body = body
  }
  abort() {
    this.onabort?.()
  }
  respond(status: number) {
    this.status = status
    this.onload?.()
  }
}

const file = new File(['0123456789'], 'clip.mp4', {type: 'video/mp4'})
const url = 'https://storage.example.com/session'
const headers = {'Content-Type': 'video/mp4'}

beforeEach(() => {
  Object.assign(globalThis, {XMLHttpRequest: FakeXMLHttpRequest})
})

test('the file is PUT with the signed headers, and each progress event is passed on', async () => {
  const onProgress = jest.fn()
  const put = putFileWithProgress({url, headers, file, onProgress})
  const xhr = FakeXMLHttpRequest.last
  expect(xhr).toMatchObject({method: 'PUT', url, headers, body: file})
  xhr.upload.onprogress?.({loaded: 4, total: 10, lengthComputable: true})
  xhr.upload.onprogress?.({loaded: 7, total: 0, lengthComputable: false})
  xhr.respond(200)
  expect(await put).toEqual({ok: true, status: 200})
  expect(onProgress.mock.calls).toEqual([
    [4, 10],
    [7, 10]
  ])
})

test('a refusal from the store resolves with its status', async () => {
  const put = putFileWithProgress({url, headers, file})
  FakeXMLHttpRequest.last.respond(403)
  expect(await put).toEqual({ok: false, status: 403})
})

test('a network error rejects like a failed fetch', async () => {
  const put = putFileWithProgress({url, headers, file})
  FakeXMLHttpRequest.last.onerror?.()
  await expect(put).rejects.toBeInstanceOf(TypeError)
})

test('aborting stops the request and rejects with a cancel', async () => {
  const uploadAbort = new AbortController()
  const put = putFileWithProgress({url, headers, file, signal: uploadAbort.signal})
  uploadAbort.abort()
  await expect(put).rejects.toBeInstanceOf(UploadCanceledError)
})

test('a request already aborted is never sent', async () => {
  const uploadAbort = new AbortController()
  uploadAbort.abort()
  const lastRequest = FakeXMLHttpRequest.last
  await expect(
    putFileWithProgress({url, headers, file, signal: uploadAbort.signal})
  ).rejects.toBeInstanceOf(UploadCanceledError)
  expect(FakeXMLHttpRequest.last).toBe(lastRequest)
})
