import {Link} from '@tanstack/react-router'
import type {ReactNode} from 'react'
import accentTextLinkClassName from '../../ui/accentTextLinkClassName'
import {cn} from '../../ui/cn'

interface Props {
  children?: ReactNode
}

const OlderItemsInHistoryLink = ({children = 'Older items in History'}: Props) => (
  <Link to='/notifications/history' className={cn(accentTextLinkClassName, 'text-xs')}>
    {children}
  </Link>
)

export default OlderItemsInHistoryLink
