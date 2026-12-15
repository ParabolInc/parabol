import {useEffect, useRef} from 'react'
import {cn} from '../../ui/cn'
import {Search} from '../../ui/icons'

interface Props {
  value: string
  onChange: (value: string) => void
  onEscape: () => void
  placeholder: string
  focusOnMount?: boolean
  className?: string
}

const TemplateSearchInput = (props: Props) => {
  const {value, onChange, onEscape, placeholder, focusOnMount, className} = props
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus()
  }, [])
  return (
    <div className={cn('relative flex min-w-0 items-center', className)}>
      <Search className='pointer-events-none absolute left-3 text-fg-muted text-lg' />
      <input
        ref={inputRef}
        type='search'
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onEscape()
        }}
        placeholder={placeholder}
        aria-label='Search templates'
        maxLength={100}
        className='h-11 w-full min-w-0 rounded-md border border-hairline-field bg-surface-card pr-3 pl-9 text-base text-fg-primary outline-none placeholder:text-fg-muted focus-visible:border-accent md:h-9 md:text-sm'
      />
    </div>
  )
}

export default TemplateSearchInput
