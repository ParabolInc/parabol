import {type DocumentNode, GraphQLError, Kind, type ValueNode, visit} from 'graphql'
import type {Plugin} from 'graphql-yoga'

// The arguments that count a page's items, as the Relay connection spec names them. A negative count reached SQL's
// LIMIT as an uncoded Postgres error
const PAGE_SIZE_ARGUMENTS = new Set(['first', 'last'])

type PageSize = {value: number} | {variableName: string; defaultValue?: number}

const pageSizesByDocument = new WeakMap<DocumentNode, PageSize[]>()

const findPageSizes = (document: DocumentNode) => {
  const knownPageSizes = pageSizesByDocument.get(document)
  if (knownPageSizes) return knownPageSizes
  const defaultsByVariableName = new Map<string, number>()
  const pageSizeValues: ValueNode[] = []
  visit(document, {
    VariableDefinition({variable, defaultValue}) {
      if (defaultValue?.kind === Kind.INT) {
        defaultsByVariableName.set(variable.name.value, Number(defaultValue.value))
      }
    },
    Argument({name, value}) {
      if (PAGE_SIZE_ARGUMENTS.has(name.value)) pageSizeValues.push(value)
    }
  })
  const pageSizes = pageSizeValues.flatMap((value): PageSize[] => {
    if (value.kind === Kind.INT) return [{value: Number(value.value)}]
    if (value.kind !== Kind.VARIABLE) return []
    const variableName = value.name.value
    return [{variableName, defaultValue: defaultsByVariableName.get(variableName)}]
  })
  pageSizesByDocument.set(document, pageSizes)
  return pageSizes
}

const readPageSize = (pageSize: PageSize, variables: Record<string, unknown>) =>
  'value' in pageSize ? pageSize.value : (variables[pageSize.variableName] ?? pageSize.defaultValue)

// Answered as a result, because graphql-ws closes the whole socket when execute throws
export const useNonNegativePageSizes = (): Plugin => ({
  onExecute({args, setResultAndStopExecution}) {
    const variables = (args.variableValues ?? {}) as Record<string, unknown>
    const hasNegativePageSize = findPageSizes(args.document).some((pageSize) => {
      const value = readPageSize(pageSize, variables)
      return typeof value === 'number' && value < 0
    })
    if (hasNegativePageSize) {
      setResultAndStopExecution({
        errors: [
          new GraphQLError('first and last must not be negative', {
            extensions: {code: 'BAD_USER_INPUT'}
          })
        ]
      })
    }
  }
})
