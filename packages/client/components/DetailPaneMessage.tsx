interface Props {
  message: string
}

const DetailPaneMessage = ({message}: Props) => (
  <div className='flex h-full items-center justify-center p-6 text-center text-fg-secondary'>
    {message}
  </div>
)

export default DetailPaneMessage
