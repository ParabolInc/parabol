import kbdClassName from '../../components/kbdClassName'

interface Props {
  listName: 'notifications' | 'History'
}

const NotificationsHotkeyHint = ({listName}: Props) => (
  <div className='mt-6 hidden text-fg-muted text-xs md:mb-auto md:block'>
    Press <kbd className={kbdClassName}>J</kbd> and <kbd className={kbdClassName}>K</kbd> to move
    through {listName}.
  </div>
)

export default NotificationsHotkeyHint
