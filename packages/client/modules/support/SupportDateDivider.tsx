interface Props {
  label: string
}

const SupportDateDivider = ({label}: Props) => {
  return (
    <div className='flex items-center gap-3 px-4 py-2'>
      <div aria-hidden className='h-px flex-1 bg-hairline' />
      <span className='text-fg-secondary text-xs'>{label}</span>
      <div aria-hidden className='h-px flex-1 bg-hairline' />
    </div>
  )
}

export default SupportDateDivider
