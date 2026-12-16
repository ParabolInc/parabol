import {useRouterState} from '@tanstack/react-router'
import {type RefObject, useEffect, useRef} from 'react'

const useFocusSelectedTabOnSwitch = (selectedTabRef?: RefObject<HTMLAnchorElement | null>) => {
  const ownTabRef = useRef<HTMLAnchorElement>(null)
  const tabRef = selectedTabRef ?? ownTabRef
  const isTabSwitchArrival = useRouterState({
    select: ({location}) => location.state.notificationsTabFocus === true
  })
  useEffect(() => {
    if (isTabSwitchArrival && document.activeElement === document.body) tabRef.current?.focus()
  }, [])
  return tabRef
}

export default useFocusSelectedTabOnSwitch
