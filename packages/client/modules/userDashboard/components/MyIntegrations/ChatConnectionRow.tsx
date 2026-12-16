import IntegrationOptionsMenu, {type IntegrationOption} from './IntegrationOptionsMenu'

interface Props {
  name: string
  detail: string | null
  options: readonly IntegrationOption[]
}

const ChatConnectionRow = ({name, detail, options}: Props) => (
  <li className='flex min-h-8 items-center gap-2 pr-3 pl-4 sm:pl-16'>
    <span className='flex min-w-0 flex-1 items-center gap-2'>
      <span className='truncate font-medium'>{name}</span>
      {detail && <span className='truncate text-fg-secondary'>{detail}</span>}
    </span>
    <IntegrationOptionsMenu ariaLabel={`${name} options`} options={options} />
  </li>
)

export default ChatConnectionRow
