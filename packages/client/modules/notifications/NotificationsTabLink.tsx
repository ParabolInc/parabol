import {createLink} from '@tanstack/react-router'
import type {ComponentProps} from 'react'

const NotificationsTabLink = createLink(
  ({'aria-current': _routerPageMark, ...anchorProps}: ComponentProps<'a'>) => <a {...anchorProps} />
)

export default NotificationsTabLink
