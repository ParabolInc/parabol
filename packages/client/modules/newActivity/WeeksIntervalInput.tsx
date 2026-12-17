import {useState} from 'react'

interface Props {
  interval: number
  onCommit: (interval: number) => void
}

// 1 to 52 weeks, as the recurrence settings dialog allows; saved on Enter or when it loses focus
const WeeksIntervalInput = ({interval, onCommit}: Props) => {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const nextInterval = Number(draft)
    if (
      draft !== null &&
      Number.isInteger(nextInterval) &&
      nextInterval >= 1 &&
      nextInterval <= 52
    ) {
      if (nextInterval !== interval) onCommit(nextInterval)
    }
    setDraft(null)
  }
  return (
    <input
      type='number'
      inputMode='numeric'
      min={1}
      max={52}
      maxLength={2}
      aria-label='Weeks between meetings'
      value={draft ?? String(interval)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setDraft(null)
      }}
      className='mx-0.5 w-11 rounded-sm border border-hairline-field bg-surface-card px-1 py-0 text-center text-base text-fg-primary [font-family:inherit] focus:border-accent focus:outline-hidden sm:text-sm'
    />
  )
}

export default WeeksIntervalInput
