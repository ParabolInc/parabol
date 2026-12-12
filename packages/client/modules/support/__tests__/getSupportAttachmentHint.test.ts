import getSupportAttachmentHint from '../getSupportAttachmentHint'

const idle = {
  uploadingImageCount: 0,
  uploadingFileCount: 0,
  copyingImageCount: 0,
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
  [{copyingImageCount: 1, uploadingImageCount: 2, uploadingFileCount: 1}, 'Copying 1 image…']
])('%o reads %s', (counts, hint) => {
  expect(getSupportAttachmentHint({...idle, attachmentCount: 3, ...counts})).toBe(hint)
})

test('nothing in flight shows no hint, even with attachments in the box', () => {
  expect(getSupportAttachmentHint(idle)).toBeNull()
  expect(getSupportAttachmentHint({...idle, attachmentCount: 2})).toBeNull()
})
