import {Link} from '@tanstack/react-router'
import type {ReactNode} from 'react'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'

interface Props {
  title: string
  logo: ReactNode
  connections: readonly {connectionId: string; name: string; accountName?: string | null}[]
}

const ChatConnectionCard = ({title, logo, connections}: Props) => (
  <section className='mb-3 rounded-lg border border-hairline bg-surface-card'>
    <div className='flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pr-4 pl-4'>
      <div className='flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline [&>svg]:size-6'>
        {logo}
      </div>
      <h2 className='m-0 min-w-0 flex-1 truncate font-semibold text-base leading-6'>{title}</h2>
      <Link to='/me/notifications' className={accentTextLinkClassName}>
        Notification settings
      </Link>
    </div>
    <ul className='m-0 list-none p-0 pb-2.5'>
      {connections.map(({connectionId, name, accountName}) => (
        <li key={connectionId} className='flex min-h-8 items-center gap-2 pr-4 pl-16'>
          <span className='truncate font-medium'>{name}</span>
          {accountName && <span className='truncate text-fg-secondary'>@{accountName}</span>}
        </li>
      ))}
    </ul>
  </section>
)

export default ChatConnectionCard
