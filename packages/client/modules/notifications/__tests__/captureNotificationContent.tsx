import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactElement} from 'react'
import {createRoot} from 'react-dom/client'
import type {NotificationContent, NotificationContentRender} from '../content/NotificationContent'

const renderIntoNewContainer = (element: ReactElement) => {
  const container = document.createElement('div')
  const root = createRoot(container)
  act(() => root.render(element))
  return {container, unmount: () => act(() => root.unmount())}
}

export const captureNotificationContent = (
  element: (render: NotificationContentRender) => ReactElement
) => {
  const capturedContents: NotificationContent[] = []
  const renderedContentComponent = renderIntoNewContainer(
    element((content) => {
      capturedContents.push(content)
      return null
    })
  )
  renderedContentComponent.unmount()
  const [content] = capturedContents
  if (!content) throw new Error('The content component never called its render prop')
  const renderedMessage = renderIntoNewContainer(<>{content.message}</>)
  const messageText = renderedMessage.container.textContent ?? ''
  const boldTexts = [...renderedMessage.container.querySelectorAll('b')].map(
    (boldElement) => boldElement.textContent ?? ''
  )
  renderedMessage.unmount()
  return {content, messageText, boldTexts}
}
