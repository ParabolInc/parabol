import type {InboxSections} from '../getInboxSections'
import NotificationsListSection from '../NotificationsListSection'
import SupportThreadRow from './SupportThreadRow'

interface Props {
  sections: Pick<InboxSections, 'pinned'>
  selectedId: string | null
  now: number
  replace: boolean
}

const InboxPinnedSection = ({sections, selectedId, now, replace}: Props) => {
  if (sections.pinned.length === 0) return null
  return (
    <NotificationsListSection heading='Pinned'>
      {sections.pinned.map((supportThread) => (
        <li key={supportThread.id}>
          <SupportThreadRow
            thread={supportThread.supportThreadRef}
            isSelected={supportThread.id === selectedId}
            now={now}
            replace={replace}
          />
        </li>
      ))}
    </NotificationsListSection>
  )
}

export default InboxPinnedSection
