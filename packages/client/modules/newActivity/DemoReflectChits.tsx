interface Props {
  count: number
  writingCount: number
}

const CHIT_SLOT = 38

const getStatus = (count: number, writingCount: number) => {
  if (count) {
    const status = `${count} team member ${count === 1 ? 'reflection' : 'reflections'}`
    return writingCount ? `${status} + ${writingCount} in progress` : status
  }
  if (writingCount) {
    return `${writingCount} team ${writingCount === 1 ? 'member' : 'members'} writing reflections...`
  }
  return ''
}

// teammates' reflections stay hidden in Reflect: each shows as a chit, and one still being written sweeps
const DemoReflectChits = ({count, writingCount}: Props) => (
  <div className='flex flex-none flex-col'>
    <span className='mb-[1em] min-h-4 text-[11px] text-fg-primary leading-4 dark:text-fg-secondary'>
      {getStatus(count, writingCount)}
    </span>
    <div className='relative h-5 w-full'>
      {Array.from({length: count + writingCount}, (_, idx) => (
        <span
          key={idx}
          className='absolute top-0 h-4 w-[30px] animate-chit-fade-in rounded-[2px] bg-surface-card shadow-[var(--shadow-card)]'
          style={{left: idx * CHIT_SLOT}}
        >
          {idx >= count && (
            <span className='m-0.5 block h-3 overflow-hidden rounded-[2px]'>
              <span
                className='block h-4 w-74 animate-chit-shift bg-[linear-gradient(90deg,var(--color-grape-500)_0%,var(--color-tomato-500)_33%,var(--color-aqua-400)_66%,var(--color-grape-500)_100%)]'
                style={{animationDelay: `${-((idx * CHIT_SLOT) / 296) * 2000}ms`}}
              />
            </span>
          )}
        </span>
      ))}
    </div>
  </div>
)

export default DemoReflectChits
