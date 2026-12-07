import {type ReactNode, useId} from 'react'
import {cn} from '../../../ui/cn'
import menuSectionTitleClass from '../../../ui/Menu/menuSectionTitleClass'

interface Props {
  label: string
  children: ReactNode
}

const NotificationPaneSection = ({label, children}: Props) => {
  const labelId = useId()
  return (
    <section className='mt-8' aria-labelledby={labelId}>
      <h3 id={labelId} className={cn(menuSectionTitleClass, 'wrap-break-word m-0 mb-2 p-0')}>
        {label}
      </h3>
      {children}
    </section>
  )
}

export default NotificationPaneSection
