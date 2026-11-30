import WhatsNewEntryId from '../WhatsNewEntryId'

describe('WhatsNewEntryId', () => {
  it('prefixes the slug with WhatsNew', () => {
    expect(WhatsNewEntryId.join('embedBlocksInPages')).toBe('WhatsNew:embedBlocksInPages')
  })

  it('round-trips join and split', () => {
    expect(WhatsNewEntryId.split(WhatsNewEntryId.join('embedBlocksInPages'))).toBe(
      'embedBlocksInPages'
    )
  })

  it('returns null for another prefix, a bare slug or an empty slug', () => {
    expect(WhatsNewEntryId.split('NewFeature:1')).toBeNull()
    expect(WhatsNewEntryId.split('embedBlocksInPages')).toBeNull()
    expect(WhatsNewEntryId.split('WhatsNew:')).toBeNull()
  })
})
