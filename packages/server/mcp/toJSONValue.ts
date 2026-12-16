import type {JSONValue} from '@modelcontextprotocol/server'

const toJSONValue = (value: unknown): JSONValue => JSON.parse(JSON.stringify(value ?? null))

export default toJSONValue
