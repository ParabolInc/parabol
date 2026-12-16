import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {MovePokerTemplateScaleValueMutation as TMovePokerTemplateScaleValueMutation} from '../__generated__/MovePokerTemplateScaleValueMutation.graphql'
import {getSortOrder} from '../shared/sortOrder'
import type {StandardMutation} from '../types/relayMutations'

graphql`
  fragment MovePokerTemplateScaleValueMutation_team on MovePokerTemplateScaleValuePayload {
    scale {
      ...TemplateScaleValueList_scale
    }
  }
`

const mutation = graphql`
  mutation MovePokerTemplateScaleValueMutation($scaleId: ID!, $label: String!, $index: Int!) {
    movePokerTemplateScaleValue(scaleId: $scaleId, label: $label, index: $index) {
      ...MovePokerTemplateScaleValueMutation_team @relay(mask: false) @alias
    }
  }
`

const MovePokerTemplateScaleValueMutation: StandardMutation<
  TMovePokerTemplateScaleValueMutation
> = (atmosphere, variables, {onError, onCompleted}) => {
  return commitMutation<TMovePokerTemplateScaleValueMutation>(atmosphere, {
    mutation,
    variables,
    optimisticUpdater: (store) => {
      const {scaleId, label, index: toIndex} = variables
      const scale = store.get(scaleId)
      const values = scale?.getLinkedRecords('values')
      if (!scale || !values) return
      const fromIndex = values.findIndex((value) => value?.getValue('label') === label)
      const movedValue = values[fromIndex]
      if (!movedValue || fromIndex === toIndex) return
      // sortOrder is a fractional position, set the way the server sets it; a value from a payload
      // that skipped it still moves in the list, and the server's answer brings its position
      const sortOrders = values.map((value) => value?.getValue('sortOrder'))
      if (sortOrders.every((sortOrder): sortOrder is string => typeof sortOrder === 'string')) {
        const positions = sortOrders.map((sortOrder) => ({sortOrder}))
        movedValue.setValue(getSortOrder(positions, fromIndex, toIndex), 'sortOrder')
      }
      scale.setLinkedRecords(
        values.toSpliced(fromIndex, 1).toSpliced(toIndex, 0, movedValue),
        'values'
      )
    },
    onCompleted,
    onError
  })
}

export default MovePokerTemplateScaleValueMutation
