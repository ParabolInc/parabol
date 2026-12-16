import NewSupportThreadOrgField from './NewSupportThreadOrgField'
import NewSupportThreadOrgPreviewRoot from './NewSupportThreadOrgPreviewRoot'

interface Props {
  disabled: boolean
  search: string
  onSearchChange: (search: string) => void
  pickedOrgId: string | null
  onPick: (orgId: string | null) => void
  onReadyOrgChange: (readyOrgId: string | null) => void
}

const NewSupportThreadOrgFieldset = (props: Props) => {
  const {disabled, search, onSearchChange, pickedOrgId, onPick, onReadyOrgChange} = props
  return (
    <fieldset disabled={disabled} className='m-0 flex min-w-0 flex-col gap-4 border-0 p-0'>
      <NewSupportThreadOrgField
        search={search}
        onSearchChange={(nextSearch) => {
          onSearchChange(nextSearch)
          onPick(null)
        }}
        pickedOrgId={pickedOrgId}
        onPick={onPick}
      />
      {pickedOrgId && (
        <NewSupportThreadOrgPreviewRoot
          key={pickedOrgId}
          orgId={pickedOrgId}
          onReadyChange={(isReady) => onReadyOrgChange(isReady ? pickedOrgId : null)}
        />
      )}
    </fieldset>
  )
}

export default NewSupportThreadOrgFieldset
