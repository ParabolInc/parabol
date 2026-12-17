import {Outlet} from '@tanstack/react-router'
import {Suspense} from 'react'
import DashContent from '~/components/Dashboard/DashContent'
import StartMeetingFAB from '~/components/StartMeetingFAB'
import useIsNewActivityEnabled from '~/hooks/useIsNewActivityEnabled'

const UserDashMain = () => {
  // this layout reads no viewer, so it uses the answer the dashboard last remembered
  const isNewActivityEnabled = useIsNewActivityEnabled(null)
  return (
    <DashContent>
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
      <StartMeetingFAB isNewActivityEnabled={isNewActivityEnabled} />
    </DashContent>
  )
}

export default UserDashMain
