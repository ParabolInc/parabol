import {useNavigate, useRouter} from '@tanstack/react-router'
import {useState} from 'react'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import SupportComposer from '../../support/SupportComposer'
import getSelectionSearch from '../getSelectionSearch'
import getSelectedSupportThreadId from './getSelectedSupportThreadId'
import NEW_SUPPORT_THREAD_ID from './NEW_SUPPORT_THREAD_ID'
import SupportNewThreadIntro from './SupportNewThreadIntro'
import SupportNewThreadOrgSelect from './SupportNewThreadOrgSelect'
import SupportPaneFoot from './SupportPaneFoot'
import SupportPaneHeader from './SupportPaneHeader'
import SupportThreadSeeLine from './SupportThreadSeeLine'

interface Props {
  startOrgs: SupportStartOrg[]
}

const SupportNewThreadPane = ({startOrgs}: Props) => {
  const [pickedOrgId, setPickedOrgId] = useState<string | null>(null)
  const navigate = useNavigate()
  const router = useRouter()
  const [createThread, isSubmitting] = useCreateSupportThreadMutation()
  const selectedOrg = startOrgs.find(({id}) => id === pickedOrgId) ?? startOrgs[0]
  if (!selectedOrg) return null
  const send = (content: string, clearEditor: () => void) => {
    createThread(
      {variables: {orgId: selectedOrg.id, content}},
      {
        onSuccess: (threadId) => {
          const selectedThreadId = getSelectedSupportThreadId(router.state.location.searchStr)
          if (selectedThreadId !== NEW_SUPPORT_THREAD_ID) return
          clearEditor()
          navigate({
            to: '/notifications',
            search: (prev) => ({
              ...prev,
              ...getSelectionSearch({kind: 'supportThread', id: threadId})
            }),
            replace: true
          })
        }
      }
    )
  }
  return (
    <>
      <SupportPaneHeader
        title='New conversation'
        subtitle='Parabol Support usually replies in under 24 hours'
      />
      <SupportThreadSeeLine orgName={selectedOrg.name} />
      <SupportNewThreadIntro />
      <SupportPaneFoot>
        {startOrgs.length > 1 && (
          <SupportNewThreadOrgSelect
            startOrgs={startOrgs}
            orgId={selectedOrg.id}
            onChange={setPickedOrgId}
          />
        )}
        <SupportComposer
          placeholder='What can we help with?'
          isSubmitting={isSubmitting}
          onSend={send}
        />
      </SupportPaneFoot>
    </>
  )
}

export default SupportNewThreadPane
