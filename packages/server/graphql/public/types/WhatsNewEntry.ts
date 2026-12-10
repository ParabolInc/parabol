import WhatsNewEntryId from 'parabol-client/shared/gqlIds/WhatsNewEntryId'
import type {WhatsNewEntryResolvers} from '../resolverTypes'

const WhatsNewEntry: WhatsNewEntryResolvers = {
  id: ({entry}) => WhatsNewEntryId.join(entry.id),
  title: ({entry}) => entry.title,
  body: ({entry}) => entry.body,
  imageUrl: ({entry}) => entry.image.src,
  imageAlt: ({entry}) => entry.image.alt,
  thumbnailUrl: ({entry}) => (entry.thumbnail ?? entry.image).src,
  media: ({entry}) => entry.media ?? null,
  actionLabel: ({entry}) => entry.action.label,
  actionPath: ({entry}) => entry.action.path,
  createdAt: ({deliveredAt}) => deliveredAt
}

export default WhatsNewEntry
