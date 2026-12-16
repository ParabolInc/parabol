import type {ConcreteRequest, NormalizationLinkedField, NormalizationSelection} from 'relay-runtime'

type PayloadObject = {[responseKey: string]: unknown}

const isPayloadObject = (value: unknown): value is PayloadObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const fillSelections = (
  selections: readonly NormalizationSelection[],
  payload: PayloadObject,
  typename: unknown
): PayloadObject => {
  let filledPayload = {...payload}
  for (const selection of selections) {
    if (selection.kind === 'ScalarField' || selection.kind === 'LinkedField') {
      const responseKey = selection.alias ?? selection.name
      const sentValue = filledPayload[responseKey]
      filledPayload[responseKey] =
        sentValue === undefined
          ? null
          : selection.kind === 'LinkedField'
            ? fillLinkedValue(selection, sentValue)
            : sentValue
    } else if (selection.kind === 'InlineFragment') {
      const isApplied = selection.abstractKey
        ? Object.hasOwn(payload, selection.abstractKey)
        : typename === undefined || typename === selection.type
      if (isApplied) filledPayload = fillSelections(selection.selections, filledPayload, typename)
    }
  }
  return filledPayload
}

const fillLinkedValue = (field: NormalizationLinkedField, sentValue: unknown): unknown => {
  if (Array.isArray(sentValue)) return sentValue.map((item) => fillLinkedValue(field, item))
  if (!isPayloadObject(sentValue)) return sentValue
  return fillSelections(field.selections, sentValue, sentValue.__typename ?? field.concreteType)
}

const fillUnsentPayloadFields = (request: ConcreteRequest, payload: PayloadObject) =>
  fillSelections(request.operation.selections, payload, undefined)

export default fillUnsentPayloadFields
