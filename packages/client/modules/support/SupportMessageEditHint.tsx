interface Props {
  error: string | null
}

const SupportMessageEditHint = ({error}: Props) => {
  if (error) {
    return (
      <p role='alert' className='m-0 text-fg-error text-xs'>
        {error}
      </p>
    )
  }
  return <p className='m-0 text-fg-muted text-xs'>Enter to save · Esc to cancel</p>
}

export default SupportMessageEditHint
