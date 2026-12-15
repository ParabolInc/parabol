import {VisuallyHidden} from '@radix-ui/react-visually-hidden'
import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useEffect, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {TeamPickerModal_teams$key} from '~/__generated__/TeamPickerModal_teams.graphql'
import type {MeetingTypeEnum} from '~/__generated__/TemplateDetails_activity.graphql'
import type {useAddPokerTemplateMutation$data} from '../../__generated__/useAddPokerTemplateMutation.graphql'
import type {useAddPromptTemplateMutation$data} from '../../__generated__/useAddPromptTemplateMutation.graphql'
import type {useAddTeamHealthTemplateMutation$data} from '../../__generated__/useAddTeamHealthTemplateMutation.graphql'
import useAddPokerTemplateMutation from '../../mutations/useAddPokerTemplateMutation'
import useAddPromptTemplateMutation from '../../mutations/useAddPromptTemplateMutation'
import useAddTeamHealthTemplateMutation from '../../mutations/useAddTeamHealthTemplateMutation'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogActions} from '../../ui/Dialog/DialogActions'
import {DialogContent} from '../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../ui/Dialog/DialogTitle'
import getMutationError from '../../utils/relay/getMutationError'
import sortByTier from '../../utils/sortByTier'
import TeamPicker from '../TeamPicker/TeamPicker'

interface Props {
  preferredTeamId: string | null | undefined
  teamsRef: TeamPickerModal_teams$key
  category: string
  parentTemplateId: string
  type: MeetingTypeEnum
  isOpen: boolean
  closeModal: () => void
  // given, the copy opens here instead of on its activity library page
  onCreated?: (templateId: string) => void
}

const TeamPickerModal = (props: Props) => {
  const {teamsRef, category, parentTemplateId, type, preferredTeamId, isOpen, closeModal} = props
  const {onCreated} = props
  const teams = useFragment(
    graphql`
      fragment TeamPickerModal_teams on Team @relay(plural: true) {
        id
        tier
        name
        orgId
        ...TeamPicker_teams
      }
    `,
    teamsRef
  )

  const [selectedTeam, setSelectedTeam] = useState(
    teams.find((team) => team.id === preferredTeamId) ?? sortByTier(teams)[0]
  )

  const [error, setError] = useState<string | null>(null)
  const [executeAddPromptTemplate, promptSubmitting] = useAddPromptTemplateMutation()
  const [executeAddPokerTemplate, pokerSubmitting] = useAddPokerTemplateMutation()
  const [executeAddTeamHealthTemplate, teamHealthSubmitting] = useAddTeamHealthTemplateMutation()
  const submitting = promptSubmitting || pokerSubmitting || teamHealthSubmitting

  useEffect(() => {
    setError(null)
  }, [selectedTeam?.id])

  const navigate = useNavigate()
  const isNavigatingAwayRef = useRef(false)

  useEffect(() => {
    if (isOpen) {
      isNavigatingAwayRef.current = false
    }
  }, [isOpen])

  // user has no teams
  if (!selectedTeam) return null

  const onError = (err: Error) => {
    setError(getMutationError(err).message)
  }

  const onTemplateCreated = (templateId: string | undefined) => {
    if (templateId) {
      isNavigatingAwayRef.current = true
    }
    closeModal()
    if (templateId && onCreated) {
      onCreated(templateId)
    } else if (templateId) {
      navigate({
        to: '/activity-library/details/$activityId',
        params: {activityId: templateId},
        state: {prevCategory: category, edit: true}
      })
    }
  }

  const handleSelectTeam = () => {
    if (submitting) {
      return
    }

    const variables = {teamId: selectedTeam.id, parentTemplateId}
    // a placeholder copy lacks fields the start page reads, so that page waits for the real one
    const optimisticConfig = onCreated ? {optimisticUpdater: undefined} : {}
    setError(null)
    if (type === 'retrospective' || type === 'teamPrompt') {
      executeAddPromptTemplate({
        variables: {...variables, type},
        ...optimisticConfig,
        onError,
        onCompleted: (res: useAddPromptTemplateMutation$data, errors) => {
          const [firstError] = errors ?? []
          if (firstError) {
            setError(firstError.message)
            return
          }
          onTemplateCreated(res.addPromptTemplate.template.id)
        }
      })
    } else if (type === 'poker') {
      executeAddPokerTemplate({
        variables,
        ...optimisticConfig,
        onError,
        onCompleted: (res: useAddPokerTemplateMutation$data) =>
          onTemplateCreated(
            res.addPokerTemplate?.useAddPokerTemplateMutation_team?.pokerTemplate?.id
          )
      })
    } else if (type === 'teamHealth') {
      executeAddTeamHealthTemplate({
        variables,
        onError,
        onCompleted: (res: useAddTeamHealthTemplateMutation$data) =>
          onTemplateCreated(res.addTeamHealthTemplate?.teamHealthTemplate?.id)
      })
    }
  }

  const handleUpgrade = () => {
    navigate({to: '/me/organizations/$orgId/billing', params: {orgId: selectedTeam.orgId}})
  }

  return (
    <Dialog isOpen={isOpen} onClose={closeModal}>
      <DialogContent
        className='w-[440px]'
        onCloseAutoFocus={(e) => {
          if (isNavigatingAwayRef.current) e.preventDefault()
        }}
      >
        <VisuallyHidden asChild>
          <DialogTitle>Select a team to clone this template</DialogTitle>
        </VisuallyHidden>
        <div className='flex flex-col gap-4'>
          <div>
            <b>Select the team</b> to manage this cloned template
          </div>
          <TeamPicker
            onSelectTeam={(teamId) => {
              const newTeam = teams.find((team) => team.id === teamId)
              newTeam && setSelectedTeam(newTeam)
            }}
            selectedTeamId={selectedTeam.id}
            teamsRef={teams}
          />
          {selectedTeam.tier === 'starter' && (
            <div>
              This team is on the <b>Starter</b> plan. <b>Upgrade</b> to clone and edit templates on
              this team.
            </div>
          )}
          {error && <div className='w-full text-fg-error'>{error}</div>}
        </div>
        <DialogActions>
          <Button variant='outline' size='md' onClick={closeModal}>
            Cancel
          </Button>
          {selectedTeam.tier === 'starter' ? (
            <Button
              variant='primary'
              size='md'
              className={cn(submitting && 'cursor-wait')}
              onClick={handleUpgrade}
            >
              Upgrade Now
            </Button>
          ) : (
            <Button
              variant='primary'
              size='md'
              className={cn(submitting && 'cursor-wait')}
              onClick={handleSelectTeam}
            >
              Clone Template
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default TeamPickerModal
