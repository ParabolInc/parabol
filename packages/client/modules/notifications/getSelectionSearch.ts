import type {SelectedHistoryItem} from './history/getSelectedHistoryItem'

const getSelectionSearch = (selection: SelectedHistoryItem | null) => ({
  notification: selection?.kind === 'notification' ? selection.id : undefined,
  meeting: selection?.kind === 'meeting' ? selection.id : undefined,
  whatsNew: selection?.kind === 'whatsNew' ? selection.id : undefined,
  thread: selection?.kind === 'thread' ? selection.id : undefined
})

export default getSelectionSearch
