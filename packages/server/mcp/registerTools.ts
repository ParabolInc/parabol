import {ProtocolError, ProtocolErrorCode, type Server} from '@modelcontextprotocol/server'
import {Logger} from '../utils/Logger'
import type {MCPContext} from './MCPContext'
import type MCPToolEntry from './MCPToolEntry'
import toolError from './toolError'

const registerTools = (server: Server, context: MCPContext, entries: MCPToolEntry[]) => {
  const entriesByName = new Map(entries.map((entry) => [entry.definition.name, entry]))
  server.setRequestHandler('tools/list', () => ({
    tools: entries.map(({definition}) => definition)
  }))
  server.setRequestHandler('tools/call', async (request) => {
    const {name} = request.params
    const entry = entriesByName.get(name)
    if (!entry) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Unknown tool: ${name}`)
    const startedAt = performance.now()
    try {
      return await entry.call(context, request.params.arguments ?? {})
    } catch (error) {
      Logger.error(error, {tags: {tool: name}, userId: context.grant.userId})
      return toolError(
        error instanceof Error ? error.message : String(error),
        'INTERNAL_SERVER_ERROR'
      )
    } finally {
      Logger.log('mcp tool', {
        tags: {
          tool: name,
          clientId: context.grant.clientId ?? 'pat',
          durationMs: Math.round(performance.now() - startedAt)
        },
        userId: context.grant.userId
      })
    }
  })
}

export default registerTools
