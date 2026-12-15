import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplateEditorBody_template$key} from '../../__generated__/TemplateEditorBody_template.graphql'
import TeamHealthTemplateQuestionEditor from '../../components/ActivityLibrary/TeamHealth/TeamHealthTemplateQuestionEditor'
import useBreakpoint from '../../hooks/useBreakpoint'
import AddTemplatePrompt from '../meeting/components/AddTemplatePrompt'
import TemplatePromptList from '../meeting/components/TemplatePromptList'
import PokerTemplateEditor from './PokerTemplateEditor'
import RetroBoardEditor from './RetroBoardEditor'
import StandupQuestionList from './StandupQuestionList'

interface Props {
  templateRef: TemplateEditorBody_template$key
}

// production's editors for retros, poker and Team Health; a standup's questions look like its answer boxes
const TemplateEditorBody = (props: Props) => {
  const {templateRef} = props
  const template = useFragment(
    graphql`
      fragment TemplateEditorBody_template on MeetingTemplate {
        id
        type
        ... on PromptTemplate {
          prompts {
            ...TemplatePromptList_prompts
            ...AddTemplatePrompt_prompts
            ...StandupQuestionList_prompts
            ...RetroBoardEditor_prompts
          }
        }
        ... on PokerTemplate {
          ...PokerTemplateEditor_template
        }
        ... on TeamHealthTemplate {
          ...TeamHealthTemplateQuestionEditor_template @alias
        }
      }
    `,
    templateRef
  )
  const {id: templateId, type, prompts} = template
  const isWide = useBreakpoint(1280)
  if (type === 'teamPrompt' && prompts) {
    return <StandupQuestionList templateId={templateId} promptsRef={prompts} />
  }
  if (type === 'retrospective' && prompts && isWide) {
    return <RetroBoardEditor templateId={templateId} promptsRef={prompts} />
  }
  if (prompts) {
    return (
      <div>
        <TemplatePromptList isOwner prompts={prompts} templateId={templateId} />
        <AddTemplatePrompt templateId={templateId} templateType={type} prompts={prompts} />
      </div>
    )
  }
  if (template.TeamHealthTemplateQuestionEditor_template) {
    return (
      <TeamHealthTemplateQuestionEditor
        templateRef={template.TeamHealthTemplateQuestionEditor_template}
        isEditing
        bankClassName='xl:ml-0'
      />
    )
  }
  return <PokerTemplateEditor templateRef={template} />
}

export default TemplateEditorBody
