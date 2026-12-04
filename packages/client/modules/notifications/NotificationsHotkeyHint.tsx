import kbdClassName from '../../components/kbdClassName'

const NotificationsHotkeyHint = () => (
  <div className='mt-6 hidden text-fg-muted text-xs md:mb-auto md:block'>
    Press <kbd className={kbdClassName}>J</kbd> and <kbd className={kbdClassName}>K</kbd> to move
    through notifications.
  </div>
)

export default NotificationsHotkeyHint
