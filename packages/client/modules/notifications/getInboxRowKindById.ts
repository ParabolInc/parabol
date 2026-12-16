import type {InboxSections} from './getInboxSections'

export type InboxRowKind = 'notification' | 'whatsNew' | 'supportThread'

const getInboxRowKindById = (sections: InboxSections): ReadonlyMap<string, InboxRowKind> =>
  new Map<string, InboxRowKind>([
    ...sections.pinned.map(({id}) => [id, 'supportThread'] as const),
    ...[...sections.whatsNew, ...sections.readWhatsNew].map(({id}) => [id, 'whatsNew'] as const),
    ...[...sections.unread, ...sections.read].map(({id}) => [id, 'notification'] as const)
  ])

export default getInboxRowKindById
