export default function doc(...paragraphs: string[]) {
  return JSON.stringify({
    type: 'doc',
    content: paragraphs.map((text) =>
      text ? {type: 'paragraph', content: [{type: 'text', text}]} : {type: 'paragraph'}
    )
  })
}
