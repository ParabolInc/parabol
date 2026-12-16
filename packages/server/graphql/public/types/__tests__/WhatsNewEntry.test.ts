import {defaultFieldResolver, type GraphQLResolveInfo} from 'graphql'
import fixtureEntry from '../../../../whatsNew/__tests__/fixtures/fixtureEntry'
import type {UserWhatsNewEntry} from '../../../../whatsNew/getWhatsNewForUser'
import type {GQLContext} from '../../../graphql'
import WhatsNewEntry from '../WhatsNewEntry'

type WhatsNewEntryField = Exclude<keyof typeof WhatsNewEntry, '__isTypeOf'>

const context = {} as GQLContext

const resolveField = async (fieldName: WhatsNewEntryField, source: UserWhatsNewEntry) => {
  const info = {fieldName} as GraphQLResolveInfo
  const resolver = WhatsNewEntry[fieldName]
  if (resolver === undefined) return defaultFieldResolver(source, {}, context, info)
  if (typeof resolver !== 'function') throw new Error(`${fieldName} must be a function`)
  return resolver(source, {}, context, info)
}

const deliveredAt = new Date('2026-11-01T00:00:00.000Z')
const expiresAt = new Date('2026-12-01T00:00:00.000Z')
const readAt = new Date('2026-11-05T00:00:00.000Z')
const media = {url: 'https://example.com/demo', label: 'Watch the demo'}

const source: UserWhatsNewEntry = {
  entry: {
    ...fixtureEntry,
    title: 'Title value',
    body: ['First paragraph', 'Second paragraph'],
    image: {src: '/images/image-value.png', alt: 'Image alt value'},
    thumbnail: {src: '/images/thumbnail-value.png'},
    action: {label: 'Label value', path: '/path-value'}
  },
  deliveredAt,
  expiresAt,
  readAt
}

const sourceWithMedia: UserWhatsNewEntry = {...source, entry: {...source.entry, media}}

const fieldsOfEntryWithoutMedia: [WhatsNewEntryField, unknown][] = [
  ['id', 'WhatsNew:fixtureEntry'],
  ['title', 'Title value'],
  ['body', ['First paragraph', 'Second paragraph']],
  ['imageUrl', '/images/image-value.png'],
  ['imageAlt', 'Image alt value'],
  ['thumbnailUrl', '/images/thumbnail-value.png'],
  ['media', null],
  ['actionLabel', 'Label value'],
  ['actionPath', '/path-value'],
  ['createdAt', deliveredAt],
  ['expiresAt', expiresAt],
  ['readAt', readAt]
]

describe('WhatsNewEntry', () => {
  test.each(fieldsOfEntryWithoutMedia)('resolves %s', async (fieldName, expected) => {
    expect(await resolveField(fieldName, source)).toEqual(expected)
  })

  it('passes the dates through as the same values', async () => {
    expect(await resolveField('createdAt', source)).toBe(deliveredAt)
    expect(await resolveField('expiresAt', source)).toBe(expiresAt)
    expect(await resolveField('readAt', source)).toBe(readAt)
  })

  it('resolves media to the entry media when it has some', async () => {
    expect(await resolveField('media', sourceWithMedia)).toEqual(media)
  })

  it('resolves thumbnailUrl to the image when the entry has no thumbnail', async () => {
    const {thumbnail: _thumbnail, ...entryWithoutThumbnail} = source.entry
    expect(await resolveField('thumbnailUrl', {...source, entry: entryWithoutThumbnail})).toBe(
      '/images/image-value.png'
    )
  })

  it('leaves readAt null for an entry nobody opened', async () => {
    expect(await resolveField('readAt', {...source, readAt: null})).toBeNull()
  })
})
