import {Link} from '@tanstack/react-router'
import type {ReactNode} from 'react'
import accentTextLinkClassName from '../../ui/accentTextLinkClassName'
import {cn} from '../../ui/cn'
import useScopeFilterSearch from './scope/useScopeFilterSearch'

interface Props {
  children?: ReactNode
}

const OlderItemsInHistoryLink = ({children = 'Older items in History'}: Props) => {
  const scopeFilterSearch = useScopeFilterSearch('/notifications')
  return (
    <Link
      to='/notifications/history'
      search={scopeFilterSearch}
      className={cn(accentTextLinkClassName, 'text-xs')}
    >
      {children}
    </Link>
  )
}

export default OlderItemsInHistoryLink
