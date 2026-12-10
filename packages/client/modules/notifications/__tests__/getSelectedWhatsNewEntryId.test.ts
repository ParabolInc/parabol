import getSelectedWhatsNewEntryId from '../getSelectedWhatsNewEntryId'

test('reads the whatsNew param', () => {
  expect(getSelectedWhatsNewEntryId('?whatsNew=WhatsNew%3AembedBlocks')).toBe(
    'WhatsNew:embedBlocks'
  )
  expect(getSelectedWhatsNewEntryId('?notification=n1&whatsNew=WhatsNew:embedBlocks')).toBe(
    'WhatsNew:embedBlocks'
  )
})

test('is null without it or when empty', () => {
  expect(getSelectedWhatsNewEntryId('')).toBeNull()
  expect(getSelectedWhatsNewEntryId('?notification=n1')).toBeNull()
  expect(getSelectedWhatsNewEntryId('?whatsNew=')).toBeNull()
})
