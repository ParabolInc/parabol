import {ArrowBack} from '~/ui/icons'
import LeftDashNavItem from './LeftDashNavItem'
import mySettingsNavItems from './mySettingsNavItems'

interface Props {
  onClick?: () => void
}

const MySettingsNav = ({onClick}: Props) => {
  return (
    <>
      <LeftDashNavItem onClick={onClick} Icon={ArrowBack} href={'/meetings'} label={'Dashboard'} />
      <div className='mt-4 mb-1 flex min-h-[32px] items-center'>
        <span className='flex-1 pl-3 font-semibold text-base text-fg-nav leading-6'>
          {'My Settings'}
        </span>
      </div>
      {mySettingsNavItems.map(({Icon, href, label}) => (
        <LeftDashNavItem key={href} onClick={onClick} Icon={Icon} href={href} label={label} />
      ))}
    </>
  )
}

export default MySettingsNav
