import type {ReactNode, Ref} from 'react'
import NotificationsNoMatch from '../NotificationsNoMatch'
import type getHistoryStatus from './getHistoryStatus'
import {HISTORY_STATUS_TEXT} from './getHistoryStatus'
import HistoryLookFurtherBack from './HistoryLookFurtherBack'

interface Props {
  status: ReturnType<typeof getHistoryStatus>
  isLookingFurtherBack: boolean
  isCapped: boolean
  hasNext: boolean
  sentinel: ReactNode
  isScopeLoaded: boolean
  onLookFurtherBack: () => void
  onClearFilters: () => void
  clearButtonRef: Ref<HTMLButtonElement>
}

const HistoryListFooter = (props: Props) => {
  const {status, isLookingFurtherBack, isCapped, hasNext, sentinel, isScopeLoaded} = props
  const {onLookFurtherBack, onClearFilters, clearButtonRef} = props
  return (
    <>
      {(status === 'noMatch' || status === 'noSupportThreads') && (
        <NotificationsNoMatch
          message={HISTORY_STATUS_TEXT[status]}
          clearLabel='Clear filters'
          onClear={onClearFilters}
          clearButtonRef={clearButtonRef}
        />
      )}
      {(isCapped || isLookingFurtherBack) && hasNext && (
        <HistoryLookFurtherBack
          isBusy={isLookingFurtherBack}
          onLookFurtherBack={onLookFurtherBack}
        />
      )}
      {isScopeLoaded && sentinel}
    </>
  )
}

export default HistoryListFooter
