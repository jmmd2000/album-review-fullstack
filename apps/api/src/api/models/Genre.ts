import { albumGenres, genres, playedArtistGenres, relatedGenres } from "@/db/schema";
import { db, type Executor } from "@/db/client";
import type { Genre, GenreCount } from "@shared/types";
import { and, asc, count, desc, eq, inArray, or, sql } from "drizzle-orm";

export class GenreModel {
  static async getAllGenres(): Promise<Genre[]> {
    return db.select().from(genres);
  }

  /** Every genre that has an album, with how many albums have it, most common first. */
  static async getGenreCounts(): Promise<GenreCount[]> {
    return db
      .select({ name: genres.name, slug: genres.slug, albumCount: count() })
      .from(genres)
      .innerJoin(albumGenres, eq(albumGenres.genreID, genres.id))
      .groupBy(genres.id)
      .orderBy(desc(count()), asc(genres.name));
  }

  static async findBySlug(slug: string, executor: Executor = db) {
    return executor
      .select()
      .from(genres)
      .where(eq(genres.slug, slug))
      .then(r => r[0]);
  }

  static async findBySlugs(slugs: string[]) {
    if (slugs.length === 0) return [];
    return db.select().from(genres).where(inArray(genres.slug, slugs));
  }

  static async createGenre(values: typeof genres.$inferInsert, executor: Executor = db) {
    return executor
      .insert(genres)
      .values(values)
      .returning()
      .then(r => r[0]);
  }

  static async getGenreIDsForAlbum(albumSpotifyID: string): Promise<number[]> {
    const rows = await db.select({ genreID: albumGenres.genreID }).from(albumGenres).where(eq(albumGenres.albumSpotifyID, albumSpotifyID));
    return rows.map(r => r.genreID);
  }

  static async getGenresForAlbumsRaw(albumSpotifyIDs: string[]) {
    if (albumSpotifyIDs.length === 0) return [];
    return db.select().from(albumGenres).innerJoin(genres, eq(genres.id, albumGenres.genreID)).where(inArray(albumGenres.albumSpotifyID, albumSpotifyIDs));
  }

  static async linkGenresToAlbum(albumSpotifyID: string, genreIDs: number[], executor: Executor = db) {
    if (genreIDs.length === 0) return;
    await executor
      .insert(albumGenres)
      .values(genreIDs.map(gid => ({ albumSpotifyID, genreID: gid })))
      .onConflictDoNothing({ target: [albumGenres.albumSpotifyID, albumGenres.genreID] });
  }

  static async unlinkGenresFromAlbum(albumSpotifyID: string, genreIDs: number[], executor: Executor = db) {
    if (genreIDs.length === 0) return;
    await executor.delete(albumGenres).where(and(eq(albumGenres.albumSpotifyID, albumSpotifyID), inArray(albumGenres.genreID, genreIDs)));
  }

  static async getRelatedGenresRaw(genreID: number) {
    const forward = await db.select().from(relatedGenres).innerJoin(genres, eq(genres.id, relatedGenres.relatedGenreID)).where(eq(relatedGenres.genreID, genreID));
    const reverse = await db.select().from(relatedGenres).innerJoin(genres, eq(genres.id, relatedGenres.genreID)).where(eq(relatedGenres.relatedGenreID, genreID));
    return [...forward, ...reverse];
  }

  // Every unordered pair of distinct genre ids, each normalised to (low, high) so a
  // pair maps to a single related_genres row no matter what order the ids arrive in.
  // Deduping the ids first means a single batched statement never touches the same
  // pair twice, and rules out self-pairs from a repeated id.
  private static buildRelatedPairs(genreIDs: number[]): [number, number][] {
    const ids = [...new Set(genreIDs)];
    const pairs: [number, number][] = [];
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        pairs.push(ids[i] < ids[j] ? [ids[i], ids[j]] : [ids[j], ids[i]]);
      }
    }
    return pairs;
  }

  static async incrementRelatedStrength(genreIDs: number[], executor: Executor = db) {
    const pairs = GenreModel.buildRelatedPairs(genreIDs);
    if (pairs.length === 0) return;

    await executor
      .insert(relatedGenres)
      .values(pairs.map(([genreID, relatedGenreID]) => ({ genreID, relatedGenreID, strength: 1 })))
      .onConflictDoUpdate({
        target: [relatedGenres.genreID, relatedGenres.relatedGenreID],
        set: {
          strength: sql`${relatedGenres.strength} + 1`,
          updatedAt: sql`now()`,
        },
      });
  }

  static async decrementRelatedStrength(genreIDs: number[], executor: Executor = db) {
    const pairs = GenreModel.buildRelatedPairs(genreIDs);
    if (pairs.length === 0) return;

    const tuples = sql.join(
      pairs.map(([genreID, relatedGenreID]) => sql`(${genreID}, ${relatedGenreID})`),
      sql`, `
    );

    await executor
      .update(relatedGenres)
      .set({
        strength: sql`GREATEST(${relatedGenres.strength} - 1, 0)`,
        updatedAt: sql`now()`,
      })
      .where(sql`(${relatedGenres.genreID}, ${relatedGenres.relatedGenreID}) in (${tuples})`);
  }

  static async updateGenre(slug: string, values: Partial<typeof genres.$inferInsert>) {
    return db.update(genres).set(values).where(eq(genres.slug, slug));
  }

  static async deleteGenre(slug: string) {
    return db.delete(genres).where(eq(genres.slug, slug));
  }

  static async getAlbumCountByGenreID(genreID: number) {
    const result = await db.select({ count: count() }).from(albumGenres).where(eq(albumGenres.genreID, genreID));
    return result[0].count;
  }

  static async getAlbumCountsByGenreIDs(genreIDs: number[], executor: Executor = db) {
    if (genreIDs.length === 0) return new Map<number, number>();
    const rows = await executor.select({ genreID: albumGenres.genreID, count: count() }).from(albumGenres).where(inArray(albumGenres.genreID, genreIDs)).groupBy(albumGenres.genreID);
    const map = new Map<number, number>();
    for (const row of rows) {
      map.set(row.genreID, row.count);
    }
    return map;
  }

  /** The given genres that a played artist has. */
  static async getGenreIDsOfPlayedArtists(genreIDs: number[], executor: Executor = db): Promise<Set<number>> {
    if (genreIDs.length === 0) return new Set();
    const rows = await executor.selectDistinct({ genreID: playedArtistGenres.genreID }).from(playedArtistGenres).where(inArray(playedArtistGenres.genreID, genreIDs));
    return new Set(rows.map(row => row.genreID));
  }

  static async deleteRelatedGenresByID(genreID: number, executor: Executor = db) {
    await executor.delete(relatedGenres).where(or(eq(relatedGenres.genreID, genreID), eq(relatedGenres.relatedGenreID, genreID)));
  }

  static async deleteGenreByID(genreID: number, executor: Executor = db) {
    await executor.delete(genres).where(eq(genres.id, genreID));
  }
}
