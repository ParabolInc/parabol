interface Props {
  text: string
}

const NewSupportThreadNotice = ({text}: Props) => (
  <p className='m-0 break-words text-fg-secondary text-sm'>{text}</p>
)

export default NewSupportThreadNotice
