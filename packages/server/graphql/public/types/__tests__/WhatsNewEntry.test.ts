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

const source: UserWhatsNewEntry = {
  entry: {...fixtureEntry, image: {src: '/images/image-value.png', alt: 'Image alt value'}},
  deliveredAt: new Date('2026-11-01T00:00:00.000Z'),
  expiresAt: new Date('2026-12-01T00:00:00.000Z'),
  readAt: null
}

describe('WhatsNewEntry', () => {
  it('resolves thumbnailUrl to the image when the entry has no thumbnail', async () => {
    const {thumbnail: _thumbnail, ...entryWithoutThumbnail} = source.entry
    expect(await resolveField('thumbnailUrl', {...source, entry: entryWithoutThumbnail})).toBe(
      '/images/image-value.png'
    )
  })
})
