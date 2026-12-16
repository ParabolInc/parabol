import type {ReactNode} from 'react'
import NotificationAvatar from '../NotificationAvatar'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'

interface Props {
  title: string
  subtitle: ReactNode
  children?: ReactNode
}

const SupportPaneHeader = ({title, subtitle, children}: Props) => {
  const headingRef = useFocusOnNarrowMount<HTMLHeadingElement>()
  return (
    <header className='-mt-6 sidebar-left:-mt-8 sticky top-0 z-10 mb-4 ml-[calc(50%-50cqw)] flex w-[100cqw] items-center gap-3 border-hairline border-b bg-surface-card px-4 sidebar-left:px-6 py-3'>
      <NotificationAvatar source={{kind: 'parabol'}} className='size-9 shrink-0' />
      <div className='min-w-0 flex-1'>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className='m-0 truncate font-semibold text-base text-fg-primary leading-[22px] outline-none'
        >
          {title}
        </h2>
        <p className='m-0 flex items-center gap-1.5 text-fg-secondary text-xs leading-4'>
          {subtitle}
        </p>
      </div>
      {children}
    </header>
  )
}

export default SupportPaneHeader
