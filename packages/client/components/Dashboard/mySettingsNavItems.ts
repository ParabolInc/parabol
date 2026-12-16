import {AccountCircle, Extension, Lock, Notifications} from '~/ui/icons'

const mySettingsNavItems = [
  {Icon: AccountCircle, href: '/me/profile', label: 'Profile'},
  {Icon: Extension, href: '/me/integrations', label: 'Integrations'},
  {Icon: Notifications, href: '/me/notifications', label: 'Notifications'},
  {Icon: Lock, href: '/me/security', label: 'Security'}
] as const

export default mySettingsNavItems
