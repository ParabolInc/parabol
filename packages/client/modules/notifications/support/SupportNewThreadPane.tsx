import {useNavigate} from '@tanstack/react-router'
import {useState} from 'react'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import SupportComposer from '../../support/SupportComposer'
import getSelectionSearch from '../getSelectionSearch'
import SupportNewThreadIntro from './SupportNewThreadIntro'
import SupportNewThreadOrgSelect from './SupportNewThreadOrgSelect'
import SupportPaneHeader from './SupportPaneHeader'
import SupportThreadFoot from './SupportThreadFoot'
import SupportThreadSeeLine from './SupportThreadSeeLine'

interface Props {
  startOrgs: SupportStartOrg[]
}

const SupportNewThreadPane = ({startOrgs}: Props) => {
  const [pickedOrgId, setPickedOrgId] = useState<string | null>(null)
  const navigate = useNavigate()
  const [createThread, isSubmitting] = useCreateSupportThreadMutation()
  const org = startOrgs.find(({id}) => id === pickedOrgId) ?? startOrgs[0]
  if (!org) return null
  const send = (content: string, clearEditor: () => void) => {
    createThread(
      {variables: {orgId: org.id, content}},
      {
        onSuccess: (threadId) => {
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
      <SupportThreadSeeLine orgName={org.name} />
      <SupportNewThreadIntro />
      <SupportThreadFoot>
        {startOrgs.length > 1 && (
          <SupportNewThreadOrgSelect
            startOrgs={startOrgs}
            orgId={org.id}
            onChange={setPickedOrgId}
          />
        )}
        <SupportComposer
          placeholder='What can we help with?'
          isSubmitting={isSubmitting}
          onSend={send}
        />
      </SupportThreadFoot>
    </>
  )
}

export default SupportNewThreadPane
