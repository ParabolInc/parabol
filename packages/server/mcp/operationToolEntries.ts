import type {Tool} from '@modelcontextprotocol/sdk/types.js'
import {parse} from 'graphql'
import type MCPToolEntry from './MCPToolEntry'
import operationTools from './operationTools'
import runGraphQL from './runGraphQL'
import toolResult from './toolResult'
import withoutSkippedSelections from './withoutSkippedSelections'

const getDefaults = ({properties = {}}: Tool['inputSchema']) =>
  Object.fromEntries(
    Object.entries(properties).flatMap(([name, schema]) =>
      'default' in schema ? [[name, schema.default]] : []
    )
  )

const operationToolEntries: MCPToolEntry[] = operationTools.map(({document, ...definition}) => {
  const defaults = getDefaults(definition.inputSchema)
  const parsedDocument = parse(document)
  return {
    definition,
    call: async (context, args) => {
      const variables = {...defaults, ...args}
      return toolResult(
        await runGraphQL(context, withoutSkippedSelections(parsedDocument, variables), variables)
      )
    }
  }
})

export default operationToolEntries
