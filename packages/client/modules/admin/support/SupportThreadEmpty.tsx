interface Props {
  message?: string
}

const SupportThreadEmpty = ({message = 'Pick a conversation to read it.'}: Props) => {
  return (
    <div className='flex h-full items-center justify-center p-6 text-center text-fg-secondary'>
      {message}
    </div>
  )
}

export default SupportThreadEmpty
