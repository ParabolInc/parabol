import graphql from 'babel-plugin-relay/macro'
import {format, startOfYear} from 'date-fns'
import {useFragment} from 'react-relay'
import type {WhatsNewPane_whatsNewEntry$key} from '../../../__generated__/WhatsNewPane_whatsNewEntry.graphql'
import {cn} from '../../../ui/cn'
import {AutoAwesome} from '../../../ui/icons'
import PaneLinkButton from '../pane/PaneLinkButton'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'
import useMarkWhatsNewReadAfterDwell from './useMarkWhatsNewReadAfterDwell'
import WhatsNewPaneImage from './WhatsNewPaneImage'
import whatsNewKickerClassName from './whatsNewKickerClassName'

interface Props {
  whatsNewEntry: WhatsNewPane_whatsNewEntry$key
}

graphql`
  query WhatsNewPaneQuery {
    viewer {
      id
      unreadNotificationCount
      ...useInboxWhatsNew_viewer
      whatsNew {
        id
        ...WhatsNewPane_whatsNewEntry
      }
    }
  }
`

const getKickerDate = (createdAt: string) => {
  const createdDate = new Date(createdAt)
  return format(createdDate, createdDate < startOfYear(Date.now()) ? 'MMMM d, yyyy' : 'MMMM d')
}

const WhatsNewPane = ({whatsNewEntry: whatsNewEntryRef}: Props) => {
  const whatsNewEntry = useFragment(
    graphql`
      fragment WhatsNewPane_whatsNewEntry on WhatsNewEntry {
        id
        title
        body
        imageUrl
        imageAlt
        media {
          url
          label
        }
        actionLabel
        actionPath
        createdAt
        readAt
      }
    `,
    whatsNewEntryRef
  )
  const {id, title, body, imageUrl, imageAlt, media, actionLabel, actionPath, createdAt, readAt} =
    whatsNewEntry
  const headingRef = useFocusOnNarrowMount<HTMLHeadingElement>()
  useMarkWhatsNewReadAfterDwell({id, readAt: readAt ?? null})
  return (
    <>
      <p className={cn(whatsNewKickerClassName, 'm-0 flex items-center gap-1')}>
        <AutoAwesome className='size-4' />
        {`What’s new · ${getKickerDate(createdAt)}`}
      </p>
      <h2
        ref={headingRef}
        tabIndex={-1}
        className='wrap-break-word mt-2 mb-4 font-semibold text-[32px] text-fg-primary leading-10 outline-none'
      >
        {title}
      </h2>
      <WhatsNewPaneImage imageUrl={imageUrl} imageAlt={imageAlt} media={media ?? null} />
      {body.map((paragraph, index) => (
        <p
          key={index}
          className={cn(
            'wrap-break-word m-0 text-base text-fg-primary leading-[26px]',
            index === 0 ? 'mt-6' : 'mt-3'
          )}
        >
          {paragraph}
        </p>
      ))}
      <div className='mt-6 flex flex-wrap gap-2'>
        <PaneLinkButton label={actionLabel} href={actionPath} />
      </div>
    </>
  )
}

export default WhatsNewPane
