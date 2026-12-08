import type {CallToolResult} from '@modelcontextprotocol/server'
import {textResult} from './toolResult'

const toolError = (message: string, code: string): CallToolResult =>
  textResult(JSON.stringify([{message, code}]), true)

export default toolError
