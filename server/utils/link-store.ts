import type { LinkSchema } from '#shared/schemas/link'
import type { H3Event } from 'h3'
import type { z } from 'zod'
import { parseURL, stringifyParsedURL } from 'ufo'
import { useSupabase } from './supabase'

type Link = z.infer<typeof LinkSchema>

const memoryStore = new Map<string, { value: string; metadata?: Record<string, unknown> }>()

export function withoutQuery(url: string): string {
  const parsed = parseURL(url)
  return stringifyParsedURL({ ...parsed, search: '' })
}

export function normalizeSlug(event: H3Event, slug: string): string {
  const { caseSensitive } = useRuntimeConfig(event)
  return caseSensitive ? slug : slug.toLowerCase()
}

export function buildShortLink(event: H3Event, slug: string): string {
  return `${getRequestProtocol(event)}://${getRequestHost(event)}/${slug}`
}

export async function putLink(event: H3Event, link: Link): Promise<void> {
  const expiration = getExpiration(event, link.expiration)

  try {
    const supabase = useSupabase()
    const { error } = await supabase
      .from('links')
      .upsert({
        slug: link.slug,
        data: JSON.stringify(link),
        expiration,
        url: withoutQuery(link.url),
        comment: link.comment || null,
      })

    if (error) throw error
  }
  catch (error) {
    console.error('Supabase error, falling back to memory:', error)
    memoryStore.set(`link:${link.slug}`, {
      value: JSON.stringify(link),
      metadata: {
        expiration,
        url: withoutQuery(link.url),
        comment: link.comment,
      },
    })
  }
}

export async function getLink(event: H3Event, slug: string, _cacheTtl?: number): Promise<Link | null> {
  try {
    const supabase = useSupabase()
    const { data, error } = await supabase
      .from('links')
      .select('data')
      .eq('slug', slug)
      .single()

    if (error || !data) {
      const item = memoryStore.get(`link:${slug}`)
      if (!item) return null
      return JSON.parse(item.value) as Link
    }
    return JSON.parse(data.data) as Link
  }
  catch (error) {
    console.error('Supabase error, falling back to memory:', error)
    const item = memoryStore.get(`link:${slug}`)
    if (!item) return null
    return JSON.parse(item.value) as Link
  }
}

export async function getLinkWithMetadata(event: H3Event, slug: string): Promise<{ link: Link | null, metadata: Record<string, unknown> | null }> {
  try {
    const supabase = useSupabase()
    const { data, error } = await supabase
      .from('links')
      .select('data, url, comment, expiration')
      .eq('slug', slug)
      .single()

    if (error || !data) {
      const item = memoryStore.get(`link:${slug}`)
      if (!item) return { link: null, metadata: null }
      return { link: JSON.parse(item.value) as Link, metadata: item.metadata || null }
    }
    return {
      link: JSON.parse(data.data) as Link,
      metadata: {
        url: data.url,
        comment: data.comment,
        expiration: data.expiration,
      },
    }
  }
  catch (error) {
    console.error('Supabase error, falling back to memory:', error)
    const item = memoryStore.get(`link:${slug}`)
    if (!item) return { link: null, metadata: null }
    return { link: JSON.parse(item.value) as Link, metadata: item.metadata || null }
  }
}

export async function deleteLink(event: H3Event, slug: string): Promise<void> {
  try {
    const supabase = useSupabase()
    const { error } = await supabase
      .from('links')
      .delete()
      .eq('slug', slug)

    if (error) throw error
  }
  catch (error) {
    console.error('Supabase error, falling back to memory:', error)
    memoryStore.delete(`link:${slug}`)
  }
}

export async function linkExists(event: H3Event, slug: string): Promise<boolean> {
  const link = await getLink(event, slug)
  return link !== null
}

interface ListLinksOptions {
  limit: number
  cursor?: string
}

interface ListLinksResult {
  links: (Link | null)[]
  list_complete: boolean
  cursor?: string
}

export async function listLinks(event: H3Event, options: ListLinksOptions): Promise<ListLinksResult> {
  try {
    const supabase = useSupabase()
    const start = options.cursor ? parseInt(options.cursor) : 0
    const { data, error } = await supabase
      .from('links')
      .select('slug, data, url, comment, expiration')
      .range(start, start + options.limit - 1)

    if (error || !data) {
      return { links: [], list_complete: true }
    }

    const links = data.map(row => ({
      ...JSON.parse(row.data),
      url: row.url,
      comment: row.comment,
      expiration: row.expiration,
    }))

    return {
      links,
      list_complete: data.length < options.limit,
      cursor: data.length >= options.limit ? String(start + options.limit) : undefined,
    }
  }
  catch (error) {
    console.error('Supabase error, falling back to memory:', error)
  const allLinks = Array.from(memoryStore.entries()).map(([_slug, item]) => ({
    ...(item.metadata ?? {}),
    ...JSON.parse(item.value),
  }))

    const start = options.cursor ? parseInt(options.cursor) : 0
    const end = start + options.limit
    const links = allLinks.slice(start, end)

    return {
      links,
      list_complete: end >= allLinks.length,
      cursor: end < allLinks.length ? String(end) : undefined,
    }
  }
}