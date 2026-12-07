import {type ReactNode, useId} from 'react'
import {cn} from '../../ui/cn'
import menuSectionTitleClass from '../../ui/Menu/menuSectionTitleClass'

interface Props {
  heading: string
  headingAction?: ReactNode
  children: ReactNode
}

const NotificationsListSection = ({heading, headingAction, children}: Props) => {
  const headingId = useId()
  return (
    <>
      <div className='flex items-baseline justify-between'>
        <h2 id={headingId} className={cn(menuSectionTitleClass, 'm-0 pt-3')}>
          {heading}
        </h2>
        {headingAction}
      </div>
      <ul aria-labelledby={headingId} className='m-0 list-none p-0'>
        {children}
      </ul>
    </>
  )
}

export default NotificationsListSection
