import type {ReactNode} from 'react'
import {RadioGroupItem} from '../../../../ui/RadioGroup/RadioGroup'

interface Props {
  value: string
  children: ReactNode
}

const NotificationChannelPickerItem = ({value, children}: Props) => (
  <label className='flex min-h-9 cursor-pointer items-center gap-2.5 rounded-sm px-2 hover:bg-surface-hover'>
    <RadioGroupItem value={value} className='shrink-0' />
    <span className='wrap-anywhere min-w-0 py-1'>{children}</span>
  </label>
)

export default NotificationChannelPickerItem
