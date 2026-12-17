import {useLocation, useNavigate, useRouter} from '@tanstack/react-router'
import {useState} from 'react'
import {parseNewActivitySearch} from './newActivitySearch'

// Whether New Activity shows its calendar, which Schedule opens as an entry of its own so Back
// closes it. While leaving the page the location is the next page's, so the last one here holds
const useScheduleView = () => {
  const navigate = useNavigate()
  const router = useRouter()
  const {pathname, searchStr, state} = useLocation()
  const [pageSearchStr, setPageSearchStr] = useState(searchStr)
  if (pathname === '/new-activity' && searchStr !== pageSearchStr) setPageSearchStr(searchStr)
  const {isScheduling} = parseNewActivitySearch(pageSearchStr)
  const open = () =>
    navigate({
      href: '/new-activity?view=schedule',
      state: {openedBySchedule: true},
      resetScroll: false
    })
  const close = () => {
    if (state.openedBySchedule) router.history.back()
    else navigate({to: '/new-activity', replace: true, resetScroll: false})
  }
  return {isScheduling, toggle: () => (isScheduling ? close() : open()), close}
}

export default useScheduleView
