import NotificationsTabs, {HISTORY_PANEL_ID, HISTORY_TAB_ID} from '../NotificationsTabs'
import notificationsListColumnClassName from '../notificationsListColumnClassName'
import notificationsListHeaderClassName from '../notificationsListHeaderClassName'
import type {SelectedHistoryItem} from './getSelectedHistoryItem'
import HistoryList from './HistoryList'
import type useHistoryRows from './useHistoryRows'

interface Props {
  historyRows: ReturnType<typeof useHistoryRows>
  unreadCount: number
  selectedItem: SelectedHistoryItem | null
  isWide: boolean
}

const HistoryColumn = ({historyRows, unreadCount, selectedItem, isWide}: Props) => (
  <section className={notificationsListColumnClassName(!!selectedItem)}>
    <div className={notificationsListHeaderClassName}>
      <NotificationsTabs selectedTab='history' unreadCount={unreadCount} />
    </div>
    <div
      role='tabpanel'
      id={HISTORY_PANEL_ID}
      aria-labelledby={HISTORY_TAB_ID}
      className='min-h-0 flex-1 overflow-y-auto'
    >
      <HistoryList
        historyRows={historyRows}
        selectedId={selectedItem?.id ?? null}
        isWide={isWide}
      />
    </div>
  </section>
)

export default HistoryColumn
