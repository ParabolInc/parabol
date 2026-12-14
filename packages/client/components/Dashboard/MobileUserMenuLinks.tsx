import {AccountBalance, AccountBox, ExitToApp} from '~/ui/icons'
import {SIGNOUT_LABEL} from '../../utils/constants'
import LeftDashNavItem from './LeftDashNavItem'

interface Props {
  handleMenuClick: () => void
}

const MobileUserMenuLinks = ({handleMenuClick}: Props) => {
  return (
    <div className='px-3 py-2.5'>
      <LeftDashNavItem
        onClick={handleMenuClick}
        Icon={AccountBox}
        href={'/me/profile'}
        label={'My Settings'}
        marksCurrentPage={false}
      />
      <LeftDashNavItem
        onClick={handleMenuClick}
        Icon={AccountBalance}
        href={'/me/organizations'}
        label={'Organizations'}
        marksCurrentPage={false}
      />
      <LeftDashNavItem
        onClick={handleMenuClick}
        Icon={ExitToApp}
        href={'/signout'}
        label={SIGNOUT_LABEL}
        marksCurrentPage={false}
      />
    </div>
  )
}

export default MobileUserMenuLinks
