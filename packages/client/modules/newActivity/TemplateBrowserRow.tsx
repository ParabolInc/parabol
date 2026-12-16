import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateBrowserRow_template$key} from '../../__generated__/TemplateBrowserRow_template.graphql'
import {cn} from '../../ui/cn'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import TemplateContentLine from './TemplateContentLine'
import TemplateFavoriteButton from './TemplateFavoriteButton'
import TemplateHoverDetails from './TemplateHoverDetails'
import TemplatePicture from './TemplatePicture'
import TemplateTooltip from './TemplateTooltip'

interface Props {
  templateRef: TemplateBrowserRow_template$key
  showType: boolean
  isFavorite: boolean
  onPick: (type: MeetingTypeEnum, templateId: string) => void
}

const TemplateBrowserRow = (props: Props) => {
  const {templateRef, showType, isFavorite, onPick} = props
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
  // the heart sits beside the row's button, not in it, and outside the tooltip that anchors to it
  return (
    <div className='group flex items-center gap-1 rounded-lg pr-2 hover:bg-surface-hover'>
      <TemplateTooltip content={<TemplateHoverDetails templateRef={template} />}>
        <button
          type='button'
          onClick={() => onPick(type, id)}
          className='flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent p-2 text-left text-fg-primary'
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
      </TemplateTooltip>
      <TemplateFavoriteButton
        templateId={id}
        templateName={name}
        isFavorite={isFavorite}
        className={cn(
          !isFavorite &&
            'opacity-0 pointer-coarse:opacity-100 focus-visible:opacity-100 group-hover:opacity-100'
        )}
      />
    </div>
  )
}

export default TemplateBrowserRow
