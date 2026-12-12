const connectionFromTemplateArray = <T extends {createdAt: Date; id: string}>(
  scoredTemplates: T[],
  first: number,
  after?: string | null
) => {
  const afterIdx = after ? scoredTemplates.findIndex((template) => template.id === after) : -1
  const startIdx = afterIdx + 1
  const nodes = scoredTemplates.slice(startIdx, startIdx + first)
  const edges = nodes.map((node) => ({
    cursor: node.id,
    node
  }))
  const firstEdge = edges[0]
  return {
    edges,
    pageInfo: {
      startCursor: firstEdge && firstEdge.cursor,
      endCursor: firstEdge ? edges[edges.length - 1]!.cursor : '',
      hasNextPage: startIdx + nodes.length < scoredTemplates.length,
      hasPreviousPage: false
    }
  }
}

export default connectionFromTemplateArray
