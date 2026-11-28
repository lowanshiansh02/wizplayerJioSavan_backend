import { Endpoints } from '#common/constants'
import { ApiContextEnum } from '#common/enums'
import { useFetch } from '#common/helpers'
import { SearchSongsUseCase } from '#modules/search/use-cases'
import { createSongPayload } from '#modules/songs/helpers'
import { CreateSongStationUseCase } from '../create-song-station/create-song-station.use-case'
import { GetSongByIdUseCase } from '../get-song-by-id/get-song-by-id.use-case'
import type { IUseCase } from '#common/types'
import type { SongAPIResponseModel, SongModel, SongSuggestionAPIResponseModel } from '#modules/songs/models'
import type { z } from 'zod'

export interface GetSongSuggestionsArgs {
  songId: string
  limit: number
}

export class GetSongSuggestionsUseCase implements IUseCase<GetSongSuggestionsArgs, z.infer<typeof SongModel>[]> {
  private readonly createSongStation: CreateSongStationUseCase
  private readonly getSongById: GetSongByIdUseCase
  private readonly searchSongs: SearchSongsUseCase

  constructor() {
    this.createSongStation = new CreateSongStationUseCase()
    this.getSongById = new GetSongByIdUseCase()
    this.searchSongs = new SearchSongsUseCase()
  }

  async execute({ songId, limit }: GetSongSuggestionsArgs) {
    try {
      const stationId = await this.createSongStation.execute(songId)

      const { data, ok } = await useFetch<z.infer<typeof SongSuggestionAPIResponseModel>>({
        endpoint: Endpoints.songs.suggestions,
        params: {
          stationid: stationId,
          k: limit
        },
        context: ApiContextEnum.ANDROID
      })

      if (data && ok) {
        const { stationid: _stationId, ...suggestions } = data

        const songs = Object.values(suggestions)
          .filter((element): element is { song: z.infer<typeof SongAPIResponseModel> } => Boolean(element?.song))
          .map((element) => createSongPayload(element.song))
          .slice(0, limit)

        if (songs.length > 0) return songs
      }
    } catch {
      // Fall back to artist/song search when JioSaavn's webradio endpoint fails or returns non-song payloads
    }

    return this.getFallbackSuggestions(songId, limit)
  }

  private async getFallbackSuggestions(songId: string, limit: number): Promise<z.infer<typeof SongModel>[]> {
    const [seedSong] = await this.getSongById.execute({ songIds: songId })
    const query = seedSong.artists.primary[0]?.name || seedSong.name
    const { results } = await this.searchSongs.execute({ query, page: 0, limit: limit + 1 })

    return results.filter((song) => song.id !== songId).slice(0, limit)
  }
}
