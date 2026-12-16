import {Link} from '@tanstack/react-router'
import useBreakpoint from '~/hooks/useBreakpoint'
import {Breakpoint, ExternalLinks} from '~/types/constEnums'
import {Bookmark, Comment, Keyboard, MailOutline} from '~/ui/icons'
import useSWVersion from '../hooks/useSWVersion'
import getSelectionSearch from '../modules/notifications/getSelectionSearch'
import NEW_SUPPORT_THREAD_ID from '../modules/notifications/support/NEW_SUPPORT_THREAD_ID'
import {MenuContent} from '../ui/Menu/MenuContent'
import {MenuItem} from '../ui/Menu/MenuItem'

const itemClassName = 'gap-2 py-2 leading-6'
const iconClassName = 'size-[18px] text-[18px] text-fg-secondary'

interface Props {
  toggleShortcuts(): void
  isMessageParabolShown: boolean
}

const TopBarHelpMenu = (props: Props) => {
  const {toggleShortcuts, isMessageParabolShown} = props
  const swVersion = useSWVersion()
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const {SUPPORT_EMAIL_ENABLED, SUPPORT_EMAIL_ADDRESS} = window.__ACTION__
  const gotoSupport = () => {
    window.open(ExternalLinks.SUPPORT, '_blank', 'noreferrer')
  }
  const gotoVersion = () => {
    window.open(
      `https://github.com/ParabolInc/parabol/releases/tag/v${__APP_VERSION__}`,
      '_blank',
      'noreferrer'
    )
  }
  return (
    <MenuContent align='end' sideOffset={4} aria-label='How may we help?'>
      <MenuItem className={itemClassName} onSelect={gotoSupport}>
        <Bookmark className={iconClassName} />
        {'Documentation'}
      </MenuItem>
      {isDesktop && (
        <MenuItem className={itemClassName} onSelect={toggleShortcuts}>
          <Keyboard className={iconClassName} />
          {'Keyboard Shortcuts'}
        </MenuItem>
      )}
      {isMessageParabolShown && (
        <MenuItem asChild className={itemClassName}>
          <Link
            to='/notifications'
            search={getSelectionSearch({kind: 'supportThread', id: NEW_SUPPORT_THREAD_ID})}
            className='hover:text-fg-primary focus:text-fg-primary'
          >
            <Comment className={iconClassName} />
            {'Message Parabol'}
          </Link>
        </MenuItem>
      )}
      {SUPPORT_EMAIL_ENABLED && (
        <MenuItem asChild className={itemClassName}>
          <a
            href={`mailto:${SUPPORT_EMAIL_ADDRESS}`}
            className='hover:text-fg-primary focus:text-fg-primary'
          >
            <MailOutline className={iconClassName} />
            {'Email Parabol Support'}
          </a>
        </MenuItem>
      )}
      <MenuItem className='text-fg-muted text-xs' onSelect={gotoVersion}>
        Version {__APP_VERSION__}
        {swVersion !== __APP_VERSION__ && ` (sw${swVersion ?? ' unknown'})`}
      </MenuItem>
    </MenuContent>
  )
}

export default TopBarHelpMenu
