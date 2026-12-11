import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import ms from 'ms'
import {useEffect, useRef} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import {commitLocalUpdate} from 'relay-runtime'
import type {ViewerNotOnTeamQuery} from '../__generated__/ViewerNotOnTeamQuery.graphql'
import useAtmosphere from '../hooks/useAtmosphere'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useMutationProps from '../hooks/useMutationProps'
import AcceptTeamInvitationMutation from '../mutations/AcceptTeamInvitationMutation'
import PushInvitationMutation from '../mutations/PushInvitationMutation'
import {Button} from '../ui/Button/Button'
import getValidRedirectParam from '../utils/getValidRedirectParam'
import DialogContent from './DialogContent'
import DialogTitle from './DialogTitle'
import Ellipsis from './Ellipsis/Ellipsis'
import InvitationCenteredCopy from './InvitationCenteredCopy'
import InvitationDialogCopy from './InvitationDialogCopy'
import InviteDialog from './InviteDialog'
import TeamInvitationWrapper from './TeamInvitationWrapper'

interface Props {
  queryRef: PreloadedQuery<ViewerNotOnTeamQuery>
}

// A refreshed session can't update the token of an open socket, so a teammate sent here again soon after reloads to
// open a new socket, and one sent here after that stays
const RETURN_WINDOW = ms('1m')

// null when the tab can't keep count, since without one nothing would stop a loop
const countRecentReturns = (redirectTo: string) => {
  const storageKey = `parabol:invitationRequiredReturns:${redirectTo}`
  try {
    const [count = 0, at = 0] = (window.sessionStorage.getItem(storageKey) ?? '')
      .split(':')
      .map(Number)
    const now = Date.now()
    const returnCount = now - at < RETURN_WINDOW ? count + 1 : 1
    window.sessionStorage.setItem(storageKey, `${returnCount}:${now}`)
    return returnCount
  } catch {
    return null
  }
}

const isSameOrigin = (url: string) =>
  URL.canParse(url, window.location.href) &&
  new URL(url, window.location.href).origin === window.location.origin

const query = graphql`
  query ViewerNotOnTeamQuery($teamId: ID, $meetingId: ID) {
    viewer {
      teamInvitation(teamId: $teamId, meetingId: $meetingId) {
        isOnTeam
        teamInvitation {
          token
        }
        teamId
        meetingId
      }
    }
  }
`

const ViewerNotOnTeam = (props: Props) => {
  const {queryRef} = props
  const data = usePreloadedQuery<ViewerNotOnTeamQuery>(query, queryRef)
  const {viewer} = data
  const {teamInvitation: payload} = viewer
  const {teamInvitation, meetingId, teamId, isOnTeam} = payload ?? {}
  const atmosphere = useAtmosphere()
  const navigate = useNavigate()
  const {onError, onCompleted} = useMutationProps()
  const requestSentRef = useRef(false)
  useDocumentTitle(`Invitation Required`, 'Invitation Required')
  useEffect(() => {
    if (requestSentRef.current) return
    requestSentRef.current = true
    if (isOnTeam) {
      const redirectTo = getValidRedirectParam() || '/meetings'
      const returnCount = countRecentReturns(redirectTo)
      if (returnCount === 1) {
        // the page that sent the viewer here checked the teams in their auth token, which can be older than their team
        atmosphere.refreshSession(() => {
          commitLocalUpdate(atmosphere, (store) => {
            store.getRoot().getLinkedRecord('viewer')?.invalidateRecord()
          })
          navigate({href: redirectTo, replace: true})
        })
      } else if (returnCount === 2 && isSameOrigin(redirectTo)) {
        window.location.replace(redirectTo)
      }
    } else if (teamInvitation) {
      AcceptTeamInvitationMutation(
        atmosphere,
        {invitationToken: teamInvitation.token},
        {navigate, meetingId}
      )
    } else if (teamId) {
      PushInvitationMutation(atmosphere, {meetingId, teamId}, {onError, onCompleted})
    }
    return undefined
  }, [])

  if (teamInvitation) return null
  return (
    <TeamInvitationWrapper>
      <InviteDialog>
        <DialogTitle>Invitation Required</DialogTitle>
        <DialogContent>
          <InvitationDialogCopy>You’re almost on the team!</InvitationDialogCopy>
          <InvitationDialogCopy>Just ask a team member for an invitation.</InvitationDialogCopy>
          <InvitationDialogCopy>This page will redirect automatically.</InvitationDialogCopy>
          <InvitationCenteredCopy>
            <Button variant='primary' size='md' disabled>
              <span>Waiting for Invitation</span>
              <Ellipsis />
            </Button>
          </InvitationCenteredCopy>
        </DialogContent>
      </InviteDialog>
    </TeamInvitationWrapper>
  )
}

export default ViewerNotOnTeam
