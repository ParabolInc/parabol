import type {ReactNode} from 'react'
import formatSupportMessageTime from './formatSupportMessageTime'

interface Props {
  authorName: string
  createdAt: string
  children: ReactNode
}

const SupportInternalNoteFrame = ({authorName, createdAt, children}: Props) => {
  return (
    <div className='flex flex-col gap-1 rounded-md border border-hairline bg-surface-well p-3'>
      <p className='m-0 font-semibold text-fg-secondary text-xs'>
        Internal note · only staff see this:
      </p>
      {children}
      <p className='m-0 text-fg-secondary text-xs'>
        {`${authorName} · ${formatSupportMessageTime(createdAt)}`}
      </p>
    </div>
  )
}

export default SupportInternalNoteFrame
