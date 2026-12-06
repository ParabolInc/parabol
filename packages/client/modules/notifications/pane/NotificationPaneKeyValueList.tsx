import paneListClassName from './paneListClassName'

interface Props {
  rows: ReadonlyArray<{key: string; name: string; value: string}>
}

const NotificationPaneKeyValueList = ({rows}: Props) => {
  return (
    <ul className={paneListClassName}>
      {rows.map(({key, name, value}) => (
        <li key={key} className='flex justify-between gap-4 px-4 py-2.5 text-sm'>
          <span className='wrap-break-word min-w-0 text-fg-secondary'>{name}</span>
          <span className='shrink-0 font-semibold text-fg-primary'>{value}</span>
        </li>
      ))}
    </ul>
  )
}

export default NotificationPaneKeyValueList
