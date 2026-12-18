import graphql from 'babel-plugin-relay/macro'
import type {ConfigureNotificationsModalQuery} from 'parabol-client/__generated__/ConfigureNotificationsModalQuery.graphql'
import React, {useEffect, useMemo} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {useLazyLoadQuery} from 'react-relay'
import {useCurrentChannel} from '../../hooks/useCurrentChannel'
import isTeamLinkedToChannel from '../../isTeamLinkedToChannel'
import {closeConfigureNotificationsModal} from '../../reducers'
import {
  configureNotificationsModalTeam,
  isConfigureNotificationsModalVisible
} from '../../selectors'
import Modal from '../Modal'
import NoLinkedTeamsModal from '../NoLinkedTeamsModal'
import Select from '../Select'
import NotificationSettings from './NotificationSettings'
import OwnLinkPrompt from './OwnLinkPrompt'

const ConfigureNotificationsModal = () => {
  const isVisible = useSelector(isConfigureNotificationsModalVisible)
  const defaultTeam = useSelector(configureNotificationsModalTeam)
  const channel = useCurrentChannel()
  const data = useLazyLoadQuery<ConfigureNotificationsModalQuery>(
    graphql`
      query ConfigureNotificationsModalQuery {
        viewer {
          teams {
            id
            name
            ...isTeamLinkedToChannel_team
            viewerTeamMember {
              id
              services {
                __typename
                id
                ... on MattermostIntegrationService {
                  notificationChannel {
                    id
                    channelId
                  }
                  ...NotificationSettings_service
                }
              }
            }
          }
        }
      }
    `,
    {}
  )

  const linkedTeams = useMemo(() => {
    const {viewer} = data
    return viewer.teams.filter((team) => channel && isTeamLinkedToChannel(team, channel.id))
  }, [data, channel])

  const [selectedTeam, setSelectedTeam] = React.useState<(typeof data.viewer.teams)[number]>()
  const currentTeam = data.viewer.teams.find(({id}) => id === selectedTeam?.id)
  const [mattermostService] =
    currentTeam?.viewerTeamMember?.services.flatMap((service) =>
      service.__typename === 'MattermostIntegrationService' ? [service] : []
    ) ?? []
  const isViewerLink = !!channel && mattermostService?.notificationChannel?.channelId === channel.id

  useEffect(() => {
    if (!selectedTeam && linkedTeams && linkedTeams.length > 0) {
      const foundDefaultTeam = linkedTeams.find((team) => team.id === defaultTeam)
      if (foundDefaultTeam) {
        setSelectedTeam(foundDefaultTeam)
      } else {
        setSelectedTeam(linkedTeams[0])
      }
    }
  }, [linkedTeams, selectedTeam])

  const dispatch = useDispatch()

  const handleClose = () => {
    dispatch(closeConfigureNotificationsModal())
  }

  if (!isVisible || !channel) {
    return null
  }

  if (!linkedTeams || linkedTeams.length === 0) {
    return (
      <NoLinkedTeamsModal
        title={`Configure notifications for ${channel.name}`}
        handleClose={handleClose}
      />
    )
  }

  return (
    <Modal
      title={`Configure notifications for ${channel.name}`}
      handleClose={handleClose}
      commitButtonLabel='Done'
    >
      <Select
        label='Choose Parabol Team'
        required={true}
        value={selectedTeam}
        options={linkedTeams}
        onChange={setSelectedTeam}
      />
      {currentTeam &&
        mattermostService &&
        (isViewerLink ? (
          <NotificationSettings serviceRef={mattermostService} teamId={currentTeam.id} />
        ) : (
          <OwnLinkPrompt teamId={currentTeam.id} teamName={currentTeam.name} />
        ))}
    </Modal>
  )
}

export default ConfigureNotificationsModal
