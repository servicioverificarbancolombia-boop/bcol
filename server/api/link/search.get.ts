import type { LinkSearchItem } from '#shared/types/link'

defineRouteMeta({
  openAPI: {
    description: 'Search all links (returns slug, url, comment for each link)',
    security: [{ bearerAuth: [] }],
  },
})

export default eventHandler(async (event) => {
  try {
    const result = await listLinks(event, { limit: 1000 })
    const list: LinkSearchItem[] = result.links
      .filter((link): link is NonNullable<typeof link> => link !== null)
      .map(link => ({
        slug: link.slug,
        url: withoutQuery(link.url),
        comment: link.comment,
      }))
    return list
  }
  catch (err) {
    console.error('Error fetching link list:', err)
    throw createError({
      status: 500,
      statusText: 'Failed to fetch link list',
    })
  }
})