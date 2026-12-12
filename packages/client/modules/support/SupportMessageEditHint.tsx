interface Props {
  error: string | null
}

const SupportMessageEditHint = ({error}: Props) => {
  if (error) {
    return (
      <p role='alert' className='mt-1 mb-0 text-fg-error text-xs'>
        {error}
      </p>
    )
  }
  return <p className='mt-1 mb-0 text-fg-muted text-xs'>Enter to save · Esc to cancel</p>
}

export default SupportMessageEditHint
