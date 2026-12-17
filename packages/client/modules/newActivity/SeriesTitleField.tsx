import {useState} from 'react'
import {Edit} from '../../ui/icons'

interface Props {
  title: string
  canRename: boolean
  onRename: (title: string) => void
}

// the series' name, renamed in place; Enter or leaving the field saves, Escape keeps the old one
const SeriesTitleField = ({title, canRename, onRename}: Props) => {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const nextTitle = draft?.trim()
    if (nextTitle && nextTitle !== title) onRename(nextTitle)
    setDraft(null)
  }
  if (!canRename) return <span className='font-semibold text-lg leading-6'>{title}</span>
  if (draft === null) {
    return (
      <button
        type='button'
        onClick={() => setDraft(title)}
        aria-label={`Rename ${title}`}
        className='group -mx-1 flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-1 text-left font-semibold text-fg-primary text-lg leading-6 [font-family:inherit] hover:bg-surface-hover'
      >
        <span className='min-w-0 truncate'>{title}</span>
        <Edit className='size-4 shrink-0 text-fg-muted group-hover:text-fg-secondary' />
      </button>
    )
  }
  return (
    <input
      autoFocus
      aria-label='Series name'
      maxLength={50}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          e.stopPropagation()
          setDraft(null)
        }
      }}
      className='-mx-1 w-full min-w-0 rounded-sm border border-accent bg-surface-card px-1 font-semibold text-fg-primary text-lg leading-6 [font-family:inherit] focus:outline-hidden'
    />
  )
}

export default SeriesTitleField
