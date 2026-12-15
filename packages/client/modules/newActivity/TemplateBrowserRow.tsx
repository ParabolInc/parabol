import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateBrowserRow_template$key} from '../../__generated__/TemplateBrowserRow_template.graphql'
import {cn} from '../../ui/cn'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import TemplateContentLine from './TemplateContentLine'
import TemplateHoverDetails from './TemplateHoverDetails'
import TemplatePicture from './TemplatePicture'

interface Props {
  templateRef: TemplateBrowserRow_template$key
  showType: boolean
  onPick: (type: MeetingTypeEnum, templateId: string) => void
}

const TemplateBrowserRow = (props: Props) => {
  const {templateRef, showType, onPick} = props
  const template = useFragment(
    graphql`
      fragment TemplateBrowserRow_template on MeetingTemplate {
        id
        name
        type
        ...TemplatePicture_template
        ...TemplateContentLine_template
        ...TemplateHoverDetails_template
      }
    `,
    templateRef
  )
  const {id, name, type} = template
  const {name: typeName, ink} = MEETING_TYPE_INFO[type]
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button
          type='button'
          onClick={() => onPick(type, id)}
          className='flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent p-2 text-left text-fg-primary hover:bg-surface-hover'
        >
          <TemplatePicture
            templateRef={template}
            className='h-12 w-[72px] rounded-md md:h-12'
            illustrationClassName='p-1'
          />
          <span className='flex min-w-0 flex-1 flex-col'>
            {showType && (
              <span className={cn('font-semibold text-xs leading-4', ink)}>{typeName}</span>
            )}
            <span className='font-semibold text-sm leading-5'>{name}</span>
            <TemplateContentLine templateRef={template} />
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side='right'
        align='start'
        sideOffset={8}
        className='hidden w-72 whitespace-normal rounded-lg border border-hairline bg-surface-raised p-3 text-left font-normal text-fg-primary shadow-lg md:block'
      >
        <TemplateHoverDetails templateRef={template} />
      </TooltipContent>
    </Tooltip>
  )
}

export default TemplateBrowserRow
