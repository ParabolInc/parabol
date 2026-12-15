import graphql from 'babel-plugin-relay/macro'
import {commitLocalUpdate, useFragment} from 'react-relay'
import type {PokerTemplateEditor_template$key} from '../../__generated__/PokerTemplateEditor_template.graphql'
import useAtmosphere from '../../hooks/useAtmosphere'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogContent} from '../../ui/Dialog/DialogContent'
import AddPokerTemplateDimension from '../meeting/components/AddPokerTemplateDimension'
import PokerTemplateScaleDetails from '../meeting/components/PokerTemplateScaleDetails'
import TemplateDimensionList from '../meeting/components/TemplateDimensionList'

interface Props {
  templateRef: PokerTemplateEditor_template$key
}

const PokerTemplateEditor = (props: Props) => {
  const {templateRef} = props
  const template = useFragment(
    graphql`
      fragment PokerTemplateEditor_template on PokerTemplate {
        id
        team {
          id
          editingScaleId
          ...PokerTemplateScaleDetails_team
        }
        dimensions {
          ...TemplateDimensionList_dimensions
          ...AddPokerTemplateDimension_dimensions
        }
      }
    `,
    templateRef
  )
  const {id: templateId, team, dimensions} = template
  const atmosphere = useAtmosphere()
  // a dimension's scale menu marks the scale it edits on the team, which opens its editor here
  const closeScale = () => {
    commitLocalUpdate(atmosphere, (store) => {
      store.get(team.id)?.setValue(null, 'editingScaleId')
    })
  }
  return (
    <div>
      <TemplateDimensionList isOwner dimensions={dimensions} templateId={templateId} />
      <AddPokerTemplateDimension templateId={templateId} dimensions={dimensions} />
      <Dialog isOpen={!!team.editingScaleId} onClose={closeScale}>
        <DialogContent>
          <div className='w-full md:w-[520px]'>
            <PokerTemplateScaleDetails team={team} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default PokerTemplateEditor
