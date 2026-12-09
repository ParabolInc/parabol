import graphql from 'babel-plugin-relay/macro'
import {Suspense, useState} from 'react'
import {useFragment} from 'react-relay'
import {PersonAdd} from '~/ui/icons'
import type {AddTeamMemberAvatarButton_teamMembers$key} from '../__generated__/AddTeamMemberAvatarButton_teamMembers.graphql'
import {TeamHealthDemo} from '../modules/demo/teamHealthDemoIds'
import {RetroDemo} from '../types/constEnums'
import {cn} from '../ui/cn'
import {Tooltip} from '../ui/Tooltip/Tooltip'
import {TooltipContent} from '../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../ui/Tooltip/TooltipTrigger'
import lazyPreload from '../utils/lazyPreload'

interface Props {
  meetingId?: string
  teamId: string
  teamMembers: AddTeamMemberAvatarButton_teamMembers$key
}

const AddTeamMemberModal = lazyPreload(
  () => import(/* webpackChunkName: 'AddTeamMemberModal' */ './AddTeamMemberModal')
)

const AddTeamMemberModalDemo = lazyPreload(
  () => import(/* webpackChunkName: 'AddTeamMemberModalDemo' */ './AddTeamMemberModalDemo')
)

const AddTeamMemberAvatarButton = (props: Props) => {
  const {meetingId, teamId, teamMembers: teamMembersRef} = props
  const teamMembers = useFragment(
    graphql`
      fragment AddTeamMemberAvatarButton_teamMembers on TeamMember @relay(plural: true) {
        ...AddTeamMemberModal_teamMembers
      }
    `,
    teamMembersRef
  )
  const isMeeting = !!meetingId
  const isDemo = meetingId === RetroDemo.MEETING_ID || meetingId === TeamHealthDemo.MEETING_ID
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => setIsOpen(true)}
            className={cn(
              'flex cursor-pointer items-center justify-center rounded-full border-2 border-current bg-transparent p-0 text-sky-500 hover:text-sky-600 focus:text-sky-600 active:text-sky-600',
              isMeeting
                ? 'h-8 w-8 text-lg min-[1280px]:h-12 min-[1280px]:w-12 min-[1280px]:text-2xl'
                : 'h-8 w-8 text-lg'
            )}
          >
            <PersonAdd className='-ml-px text-[length:inherit]' />
          </button>
        </TooltipTrigger>
        <TooltipContent>Invite to Team</TooltipContent>
      </Tooltip>
      {/* the modal's code loads while it's closed, so its own boundary keeps that from blanking the page */}
      <Suspense fallback={null}>
        {isDemo ? (
          <AddTeamMemberModalDemo isOpen={isOpen} onClose={() => setIsOpen(false)} />
        ) : (
          <AddTeamMemberModal
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            meetingId={meetingId}
            teamId={teamId}
            teamMembers={teamMembers}
          />
        )}
      </Suspense>
    </>
  )
}

export default AddTeamMemberAvatarButton
