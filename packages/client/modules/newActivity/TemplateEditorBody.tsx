import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import {useFragment} from 'react-relay'
import type {TemplateEditorBody_template$key} from '../../__generated__/TemplateEditorBody_template.graphql'
import TeamHealthTemplateQuestionEditor from '../../components/ActivityLibrary/TeamHealth/TeamHealthTemplateQuestionEditor'
import useBreakpoint from '../../hooks/useBreakpoint'
import AddTemplatePrompt from '../meeting/components/AddTemplatePrompt'
import TemplatePromptList from '../meeting/components/TemplatePromptList'
import EditorStage from './EditorStage'
import PokerBoardEditor from './PokerBoardEditor'
import PokerTemplateEditor from './PokerTemplateEditor'
import RetroBoardEditor from './RetroBoardEditor'
import StandupBoardEditor from './StandupBoardEditor'
import StandupQuestionList from './StandupQuestionList'

interface Props {
  templateRef: TemplateEditorBody_template$key
  // above a narrow screen's editor, where the title row has no room for it
  narrowHeader: ReactNode
}

const TemplateEditorBody = (props: Props) => {
  const {templateRef, narrowHeader} = props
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
            ...StandupBoardEditor_prompts
            ...RetroBoardEditor_prompts
          }
        }
        ... on PokerTemplate {
          ...PokerTemplateEditor_template
          ...PokerBoardEditor_template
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
  if (isWide && type === 'retrospective' && prompts) {
    return <RetroBoardEditor templateId={templateId} promptsRef={prompts} />
  }
  if (isWide && type === 'poker') {
    return <PokerBoardEditor templateRef={template} />
  }
  if (isWide && type === 'teamPrompt' && prompts) {
    return <StandupBoardEditor templateId={templateId} promptsRef={prompts} />
  }
  const editor =
    type === 'teamPrompt' && prompts ? (
      <StandupQuestionList templateId={templateId} promptsRef={prompts} />
    ) : prompts ? (
      <div>
        <TemplatePromptList isOwner prompts={prompts} templateId={templateId} />
        <AddTemplatePrompt templateId={templateId} templateType={type} prompts={prompts} />
      </div>
    ) : template.TeamHealthTemplateQuestionEditor_template ? (
      <TeamHealthTemplateQuestionEditor
        templateRef={template.TeamHealthTemplateQuestionEditor_template}
        isEditing
        bankClassName='xl:ml-0'
      />
    ) : (
      <PokerTemplateEditor templateRef={template} />
    )
  if (isWide) {
    return (
      <EditorStage>
        <div className='h-full overflow-auto p-4'>{editor}</div>
      </EditorStage>
    )
  }
  return (
    <div className='absolute inset-0 overflow-auto p-4'>
      {narrowHeader}
      {editor}
    </div>
  )
}

export default TemplateEditorBody
