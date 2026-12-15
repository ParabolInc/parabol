import '../../../tiptap/extensions/__tests__/installHappyDom'
import type {Editor, JSONContent} from '@tiptap/core'
import {commitMutation as commitMutationReal} from 'react-relay'
import type Atmosphere from '../../../Atmosphere'
import {getUpload, startUpload} from '../../../tiptap/extensions/fileUpload/uploadRegistry'
import holdSupportSend from '../holdSupportSend'

jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))

interface UploadCommitConfig {
  onCompleted: (response: unknown, errors: unknown) => void
}

const commitMutation = jest.mocked(commitMutationReal)
const atmosphere = {eventEmitter: {emit: jest.fn()}} as unknown as Atmosphere
const hostedSrc = 'https://parabol.test/assets/User/user-1/assets/screenshot.avif'

let uploadCount = 0
const beginUpload = () => {
  const localSrc = `blob:https://parabol.test/held-${++uploadCount}`
  const file = new File(['png'], 'screenshot.png', {type: 'image/png'})
  startUpload(atmosphere, {
    localSrc,
    file,
    targetType: 'image',
    assetScope: 'User',
    scopeKey: 'user-1'
  })
  const uploadCommit = commitMutation.mock.calls.at(-1)![1] as unknown as UploadCommitConfig
  return {
    localSrc,
    finish: () => uploadCommit.onCompleted({uploadUserAsset: {url: hostedSrc}}, null)
  }
}

const boxWith = (localSrc: string) => {
  const contentJSON: JSONContent = {
    type: 'doc',
    content: [
      {type: 'paragraph', content: [{type: 'text', text: 'Hello'}]},
      {type: 'imageBlock', attrs: {src: localSrc}}
    ]
  }
  const box = {
    isDestroyed: false,
    getJSON: () => contentJSON,
    setEditable: jest.fn(),
    commands: {clearOnSubmit: jest.fn()}
  }
  return box as unknown as Editor
}

test('an upload that finishes right after Send, before anything renders, starts the send once', () => {
  const screenshot = beginUpload()
  const send = jest.fn()
  holdSupportSend(atmosphere, boxWith(screenshot.localSrc), send)
  expect(send).not.toHaveBeenCalled()
  screenshot.finish()
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0]![0]).toContain(hostedSrc)
  expect(send.mock.calls[0]![0]).not.toContain('blob:')
  expect(getUpload(screenshot.localSrc)).toBeDefined()
  send.mock.calls[0]![1](true)
  expect(getUpload(screenshot.localSrc)).toBeUndefined()
})

test('an upload that finished just before Send starts the send at once', () => {
  const screenshot = beginUpload()
  screenshot.finish()
  const send = jest.fn()
  const heldSend = holdSupportSend(atmosphere, boxWith(screenshot.localSrc), send)
  expect(send).toHaveBeenCalledTimes(1)
  expect(heldSend.getDraft()?.isSending).toBe(true)
})
