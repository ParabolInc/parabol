import getPendingMessageCopy, {type PendingMessageCopyInput} from '../getPendingMessageCopy'

const waitingWithNothingInFlight: PendingMessageCopyInput = {
  status: 'waiting',
  isBehindEarlierMessage: false,
  uploadingAttachmentTypes: [],
  failedAttachmentTypes: [],
  hasContentBesidesFailed: true
}

test.each([
  [['image'], 'Posting when the image finishes uploading'],
  [['file'], 'Posting when the file finishes uploading'],
  [['image', 'file'], 'Posting when the attachments finish uploading'],
  [['image', 'image'], 'Posting when the attachments finish uploading']
] as const)('waiting on %o reads %s', (uploadingAttachmentTypes, statusText) => {
  expect(
    getPendingMessageCopy({
      ...waitingWithNothingInFlight,
      uploadingAttachmentTypes: [...uploadingAttachmentTypes]
    })
  ).toEqual({statusText, actions: []})
})

test('a message behind another waits for it', () => {
  expect(
    getPendingMessageCopy({...waitingWithNothingInFlight, isBehindEarlierMessage: true})
  ).toEqual({statusText: 'Posting after your earlier message', actions: []})
})

test('a message still uploading says so, even behind another', () => {
  expect(
    getPendingMessageCopy({
      ...waitingWithNothingInFlight,
      isBehindEarlierMessage: true,
      uploadingAttachmentTypes: ['image']
    }).statusText
  ).toBe('Posting when the image finishes uploading')
})

test.each([
  [['image'], "Not posted: the image didn't upload"],
  [['file'], "Not posted: the file didn't upload"],
  [['image', 'file'], "Not posted: an attachment didn't upload"]
] as const)('a failed %o reads %s', (failedAttachmentTypes, statusText) => {
  expect(
    getPendingMessageCopy({
      ...waitingWithNothingInFlight,
      status: 'failed',
      failedAttachmentTypes: [...failedAttachmentTypes]
    })
  ).toEqual({statusText, actions: ['Try again', 'Post without it']})
})

test('Discard is offered when the failed attachments were the whole message', () => {
  expect(
    getPendingMessageCopy({
      ...waitingWithNothingInFlight,
      status: 'failed',
      failedAttachmentTypes: ['image'],
      hasContentBesidesFailed: false
    })
  ).toEqual({statusText: "Not posted: the image didn't upload", actions: ['Try again', 'Discard']})
})

test('a refused send can be tried again or discarded', () => {
  expect(getPendingMessageCopy({...waitingWithNothingInFlight, status: 'sendFailed'})).toEqual({
    statusText: 'Not posted',
    actions: ['Try again', 'Discard']
  })
})

test('a message on its way shows no line', () => {
  expect(getPendingMessageCopy({...waitingWithNothingInFlight, status: 'sending'})).toEqual({
    statusText: null,
    actions: []
  })
})

test.each([
  [['image'], 'Starts when the image finishes uploading'],
  [['file'], 'Starts when the file finishes uploading'],
  [['image', 'file'], 'Starts when the attachments finish uploading']
] as const)('a new conversation waiting on %o reads %s', (uploadingAttachmentTypes, statusText) => {
  expect(
    getPendingMessageCopy({
      ...waitingWithNothingInFlight,
      isNewThread: true,
      uploadingAttachmentTypes: [...uploadingAttachmentTypes]
    })
  ).toEqual({statusText, actions: []})
})
