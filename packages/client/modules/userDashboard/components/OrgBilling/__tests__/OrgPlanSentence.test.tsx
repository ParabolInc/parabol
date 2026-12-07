import '../../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ComponentProps} from 'react'
import {createRoot} from 'react-dom/client'
import OrgPlanSentence from '../OrgPlanSentence'

const renderPlanParagraph = (props: ComponentProps<typeof OrgPlanSentence>) => {
  const planParagraph = document.createElement('p')
  const root = createRoot(planParagraph)
  act(() => root.render(<OrgPlanSentence {...props} />))
  const planParts = Array.from(planParagraph.children, ({tagName, className, textContent}) => ({
    tagName,
    className,
    textContent
  }))
  act(() => root.unmount())
  return planParts
}

test('names the plan', () => {
  expect(renderPlanParagraph({name: 'Acme', tier: 'team', billingTier: 'team'})).toEqual([
    {tagName: 'SPAN', className: 'font-semibold', textContent: 'Acme'},
    {tagName: 'SPAN', className: 'font-normal', textContent: ' is currently on the '},
    {tagName: 'SPAN', className: 'font-semibold', textContent: 'Team Plan.'}
  ])
})

test('names a free trial', () => {
  const planParts = renderPlanParagraph({name: 'Acme', tier: 'team', billingTier: 'starter'})
  expect(planParts.map(({textContent}) => textContent).join('')).toBe(
    'Acme is currently on a Free Trial for the Team Plan.'
  )
})
