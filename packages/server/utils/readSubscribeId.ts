// graphql-ws writes a subscribe message's id ahead of its payload, so a message too long to parse is read from its start
const SUBSCRIBE_MESSAGE_START = /^\{"id":"([^"\\]{1,64})","type":"subscribe"/
const MESSAGE_START_BYTES = 128

const readSubscribeId = (message: ArrayBuffer) =>
  SUBSCRIBE_MESSAGE_START.exec(
    Buffer.from(message).subarray(0, MESSAGE_START_BYTES).toString()
  )?.[1]

export default readSubscribeId
