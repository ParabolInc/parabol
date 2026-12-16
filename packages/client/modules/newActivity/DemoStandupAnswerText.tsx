interface Props {
  description: string
  typed: string
  isFocused: boolean
}

const DemoStandupAnswerText = ({description, typed, isFocused}: Props) => (
  <div className='flex-1 px-3 pt-3 pb-2 text-sm leading-5'>
    {typed || <span className='text-fg-muted'>{description || 'Write your answer'}</span>}
    {isFocused && typed && (
      <span className='ml-px inline-block h-3.5 w-px animate-pulse bg-fg-primary align-[-2px]' />
    )}
  </div>
)

export default DemoStandupAnswerText
