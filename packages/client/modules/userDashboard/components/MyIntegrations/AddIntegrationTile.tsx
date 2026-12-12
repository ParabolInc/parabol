import type {ReactNode} from 'react'
import {Button} from '../../../../ui/Button/Button'

interface Props {
  logo: ReactNode
  title: string
  host?: string | false | null
  disabled?: boolean
  onClick: () => void
}

const AddIntegrationTile = ({logo, title, host, disabled, onClick}: Props) => (
  <Button
    disabled={disabled}
    onClick={onClick}
    className='min-w-0 shrink justify-start gap-2.5 whitespace-normal rounded-lg border border-hairline bg-surface-card px-3 py-2.5 text-left font-medium text-fg-primary text-sm hover:bg-surface-hover'
  >
    <span className='flex size-7 shrink-0 items-center justify-center [&>svg]:size-6'>{logo}</span>
    <span className='min-w-0'>
      <span className='block truncate'>{title}</span>
      {host && <span className='block truncate text-fg-secondary text-xs'>{host}</span>}
    </span>
  </Button>
)

export default AddIntegrationTile
