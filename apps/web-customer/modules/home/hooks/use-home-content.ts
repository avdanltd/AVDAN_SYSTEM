'use client'

import { useQuery } from '@tanstack/react-query'

import { DEFAULT_HOME_CONTENT } from '../lib/default-content'
import { homeService } from '../services/home.service'
import type { HomeContent } from '../types'

/**
 * Home campaign content: the admin-managed version when the API has one, else the bundled defaults.
 * Any part the API leaves out falls back to the default for that part only.
 */
export function useHomeContent(): HomeContent {
  const { data } = useQuery({
    queryKey: ['home-content'],
    queryFn: homeService.getContent,
    retry: false,
    staleTime: 5 * 60_000,
  })
  if (!data) return DEFAULT_HOME_CONTENT
  return {
    slides: (data.slides ?? DEFAULT_HOME_CONTENT.slides).slice(0, 6),
    strip: data.strip === undefined ? DEFAULT_HOME_CONTENT.strip : data.strip,
    pair: data.pair ?? DEFAULT_HOME_CONTENT.pair,
    seller: data.seller === undefined ? DEFAULT_HOME_CONTENT.seller : data.seller,
  }
}
