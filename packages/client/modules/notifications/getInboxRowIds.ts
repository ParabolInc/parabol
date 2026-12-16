import getInboxReadRows from './getInboxReadRows'
import type {InboxSections} from './getInboxSections'

const getInboxRowIds = (sections: InboxSections): readonly string[] => [
  ...sections.pinned.map(({id}) => id),
  ...sections.whatsNew.map(({id}) => id),
  ...sections.unread.map(({id}) => id),
  ...getInboxReadRows(sections).map(({row}) => row.id)
]

export default getInboxRowIds
