import {useLocation} from '@tanstack/react-router'
import Redirect from '../routing/Redirect'
import matchPath from '../utils/matchPath'

const OpenNotifsRedirect = () => {
  const isDigestLanding = useLocation({
    select: ({pathname, searchStr}) =>
      !!matchPath('/me/tasks', pathname) && !!new URLSearchParams(searchStr).get('openNotifs')
  })
  return isDigestLanding ? <Redirect to='/notifications' replace /> : null
}

export default OpenNotifsRedirect
