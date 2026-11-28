import { useFetch } from '#common/helpers'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetSongSuggestionsUseCase } from './get-song-suggestions.use-case'

vi.mock('#common/helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#common/helpers')>()
  return {
    ...actual,
    useFetch: vi.fn()
  }
})

const makeApiSong = (id: string, title: string, artistName = 'Arijit Singh') => ({
  id,
  title,
  subtitle: '',
  header_desc: '',
  type: 'song',
  perma_url: `https://www.jiosaavn.com/song/${id}`,
  image: 'http://c.saavncdn.com/test/150x150.jpg',
  language: 'hindi',
  year: '2013',
  play_count: '100',
  explicit_content: '0',
  list_count: '0',
  list_type: '',
  list: '',
  more_info: {
    music: artistName,
    album_id: '1',
    album: 'Test Album',
    label: 'Test Label',
    origin: 'none',
    is_dolby_content: false,
    '320kbps': 'true',
    encrypted_media_url: '',
    encrypted_cache_url: '',
    album_url: 'https://www.jiosaavn.com/album/1',
    duration: '200',
    rights: { code: '0', cacheable: 'true', delete_cached_object: 'false', reason: '' },
    cache_state: 'false',
    has_lyrics: 'false',
    lyrics_snippet: '',
    starred: 'false',
    copyright_text: '',
    artistMap: {
      primary_artists: [{ id: '10', name: artistName, role: 'primary_artists', image: '', type: 'artist', url: '' }],
      featured_artists: [],
      artists: []
    },
    release_date: null,
    label_url: '',
    vcode: '',
    vlink: '',
    triller_available: false,
    request_jiotune_flag: false,
    webp: 'false',
    lyrics_id: ''
  }
})

describe('GetSongSuggestionsUseCase', () => {
  const mockedUseFetch = vi.mocked(useFetch)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns suggestions from webradio when valid song items are present', async () => {
    mockedUseFetch.mockResolvedValueOnce({ data: { stationid: 'station-1' }, ok: true }).mockResolvedValueOnce({
      data: {
        stationid: 'station-1',
        '0': { song: makeApiSong('song-1', 'Suggested One') },
        '1': { song: makeApiSong('song-2', 'Suggested Two') }
      },
      ok: true
    })

    const useCase = new GetSongSuggestionsUseCase()
    const result = await useCase.execute({ songId: 'aRZbUYD7', limit: 2 })

    expect(result).toHaveLength(2)
    expect(result.map((s) => s.id)).toEqual(['song-1', 'song-2'])
  })

  it('falls back to artist song search when webradio returns non-song fields', async () => {
    mockedUseFetch
      .mockResolvedValueOnce({ data: { stationid: 'station-1' }, ok: true })
      .mockResolvedValueOnce({
        data: {
          stationid: 'station-1',
          error: { msg: 'blocked' }
        },
        ok: true
      })
      .mockResolvedValueOnce({
        data: { songs: [makeApiSong('aRZbUYD7', 'Tum Hi Ho', 'Mithoon')] },
        ok: true
      })
      .mockResolvedValueOnce({
        data: {
          total: 2,
          start: 0,
          results: [
            makeApiSong('aRZbUYD7', 'Tum Hi Ho', 'Mithoon'),
            makeApiSong('fallback-1', 'Chahun Main Ya Naa', 'Mithoon')
          ]
        },
        ok: true
      })

    const useCase = new GetSongSuggestionsUseCase()
    const result = await useCase.execute({ songId: 'aRZbUYD7', limit: 5 })

    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('fallback-1')
  })

  it('falls back to artist song search when creating station fails', async () => {
    mockedUseFetch
      .mockResolvedValueOnce({ data: {}, ok: false })
      .mockResolvedValueOnce({
        data: { songs: [makeApiSong('aRZbUYD7', 'Tum Hi Ho', 'Arijit Singh')] },
        ok: true
      })
      .mockResolvedValueOnce({
        data: {
          total: 1,
          start: 0,
          results: [makeApiSong('fallback-2', 'Apna Bana Le', 'Arijit Singh')]
        },
        ok: true
      })

    const useCase = new GetSongSuggestionsUseCase()
    const result = await useCase.execute({ songId: 'aRZbUYD7', limit: 5 })

    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('fallback-2')
  })
})
