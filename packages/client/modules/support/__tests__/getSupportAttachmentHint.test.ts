import getSupportAttachmentHint from '../getSupportAttachmentHint'

const countsWithNothingInFlight = {
  uploadingImageCount: 0,
  uploadingFileCount: 0,
  copyingImageCount: 0,
  failedCopyCount: 0,
  attachmentCount: 0
}

test.each([
  [{uploadingImageCount: 1}, 'Uploading 1 image · You can send now'],
  [{uploadingImageCount: 3}, 'Uploading 3 images · You can send now'],
  [{uploadingFileCount: 1}, 'Uploading 1 file · You can send now'],
  [{uploadingFileCount: 2}, 'Uploading 2 files · You can send now'],
  [{uploadingImageCount: 1, uploadingFileCount: 1}, 'Uploading 2 attachments · You can send now'],
  [{copyingImageCount: 1}, 'Copying 1 image…'],
  [{copyingImageCount: 2}, 'Copying 2 images…'],
  [{copyingImageCount: 1, uploadingImageCount: 2, uploadingFileCount: 1}, 'Copying 1 image…'],
  [{failedCopyCount: 1}, "Couldn't copy 1 image. Remove it to send."],
  [{failedCopyCount: 2}, "Couldn't copy 2 images. Remove them to send."],
  [
    {failedCopyCount: 1, copyingImageCount: 1, uploadingImageCount: 1},
    "Couldn't copy 1 image. Remove it to send."
  ]
])('%o reads %s', (counts, hint) => {
  expect(
    getSupportAttachmentHint({...countsWithNothingInFlight, attachmentCount: 3, ...counts})
  ).toBe(hint)
})

test('nothing in flight shows no hint, even with attachments in the box', () => {
  expect(getSupportAttachmentHint(countsWithNothingInFlight)).toBeNull()
  expect(getSupportAttachmentHint({...countsWithNothingInFlight, attachmentCount: 2})).toBeNull()
})
