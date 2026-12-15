import type {ReactNode} from 'react'
import formatSupportMessageTime from './formatSupportMessageTime'
import SupportMessageEditedLabel from './SupportMessageEditedLabel'

interface Props {
  authorName: string
  createdAt?: string
  editedAt: string | null
  children: ReactNode
}

const SupportInternalNoteFrame = ({authorName, createdAt, editedAt, children}: Props) => {
  return (
    <div className='flex flex-col gap-1 rounded-md border border-hairline bg-surface-well p-3'>
      <p className='m-0 font-semibold text-fg-secondary text-xs'>
        Internal note · only staff see this:
      </p>
      {children}
      <p className='m-0 text-fg-secondary text-xs'>
        {createdAt ? `${authorName} · ${formatSupportMessageTime(createdAt)}` : authorName}
        <SupportMessageEditedLabel editedAt={editedAt} />
      </p>
    </div>
  )
}

export default SupportInternalNoteFrame
