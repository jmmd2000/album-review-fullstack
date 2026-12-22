import { db, closeDatabase, query } from "@/db/client";
import { genres } from "@/db/schema";
import { mockReviewData, mockUpdateData } from "./constants";
import { resetTables } from "./testUtils";
import { beforeEach, afterEach, afterAll, test, expect, describe } from "vitest";
import type { Genre } from "@shared/types";
import { GenreModel } from "@/api/models/Genre";
import { PlayedTrackModel } from "@/api/models/PlayedTrack";
import { api } from "./apiRequest";
import { adminCookie } from "./adminCookie";

const authCookie = adminCookie();
const albumID = mockReviewData.album.id;

beforeEach(async () => {
  await resetTables(query);
});

afterEach(async () => {
  await resetTables(query);
});

afterAll(async () => {
  await closeDatabase();
});

// A second album by the same artist. It has no tracks, because track IDs are unique and the mock's are already taken.
async function createSecondAlbum(genreNames: string[]) {
  const res = await api.post(
    "/api/albums/create",
    { ...mockReviewData, album: { ...mockReviewData.album, id: "7fRrTyKvE4Skh93v97gtcU", name: "Midnight Rockers" }, ratedTracks: [], genres: genreNames },
    authCookie
  );
  expect(res.status).toBe(201);
}

test("album creation stores genres", async () => {
  const create = await api.post("/api/albums/create", mockReviewData, authCookie);
  expect(create.status).toBe(201);

  const res = await api.get(`/api/albums/${albumID}?includeGenres=true`, authCookie);
  expect(res.status).toBe(200);

  const body = await res.json();
  const albumGenres = (body.albumGenres as Genre[]).map(g => g.name).sort();
  const allGenres = (body.allGenres as Genre[]).map(g => g.name).sort();
  const expected = [...mockReviewData.genres].sort();
  expect(albumGenres).toEqual(expected);
  expect(allGenres).toEqual(expected);
});

test("the public album page gets the album's genres but not the full genre list", async () => {
  const create = await api.post("/api/albums/create", mockReviewData, authCookie);
  expect(create.status).toBe(201);

  const res = await api.get(`/api/albums/${albumID}`);
  expect(res.status).toBe(200);

  const body = await res.json();
  expect(body).not.toHaveProperty("allGenres");
  expect((body.albumGenres as Genre[]).map(g => g.name).sort()).toEqual([...mockReviewData.genres].sort());
});

test("filter albums by genre", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);

  const res = await api.get(`/api/albums?genres=${encodeURIComponent("pop")}`, authCookie);
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.albums.length).toBe(1);
  expect(body.albums[0]).toHaveProperty("spotifyID", albumID);
  expect(body.totalCount).toBe(1);
});

test("filtering by several genres returns albums with any of them, once each", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);
  await createSecondAlbum(["rock"]);

  const either = await (await api.get(`/api/albums?genres=${encodeURIComponent("pop,rock")}`, authCookie)).json();
  expect(either.albums).toHaveLength(2);
  expect(either.totalCount).toBe(2);

  // pop and jazz are both on the first album
  const both = await (await api.get(`/api/albums?genres=${encodeURIComponent("pop,jazz")}`, authCookie)).json();
  expect(both.albums).toHaveLength(1);
  expect(both.totalCount).toBe(1);
});

test("the album list returns each genre with its album count, most common first", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);
  await createSecondAlbum(["pop", "rock"]);

  const body = await (await api.get("/api/albums", authCookie)).json();
  expect(body.genres).toEqual([
    { name: "pop", slug: "pop", albumCount: 2 },
    { name: "hip-hop", slug: "hip-hop", albumCount: 1 },
    { name: "jazz", slug: "jazz", albumCount: 1 },
    { name: "rock", slug: "rock", albumCount: 1 },
  ]);
});

test("updating genres replaces old entries", async () => {
  const create = await api.post("/api/albums/create", mockReviewData, authCookie);
  expect(create.status).toBe(201);

  const current = await (await api.get(`/api/albums/${albumID}`, authCookie)).json();
  const updateData = { ...mockUpdateData, album: current.album };

  const update = await api.put(`/api/albums/${albumID}/edit`, updateData, authCookie);
  expect(update.status).toBe(200);

  const res = await api.get(`/api/albums/${albumID}?includeGenres=true`, authCookie);
  const body = await res.json();
  const names = (body.albumGenres as Genre[]).map(g => g.name).sort();
  expect(names).toEqual(["genre1", "genre2", "genre3"]);
  const allNames = (body.allGenres as Genre[]).map(g => g.name).sort();
  expect(allNames).toEqual(["genre1", "genre2", "genre3"]);
});

test("deleting album clears unused genres", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);

  const del = await api.delete(`/api/albums/${albumID}`, authCookie);
  expect(del.status).toBe(204);

  // The album list leaves out genres with no albums, so read the table itself
  const rows = await db.select().from(genres);
  expect(rows).toHaveLength(0);
});

describe("a genre that a played artist has", () => {
  const playedArtistID = "played-artist";

  const genresOfPlayedArtist = async () => {
    const result = await query("SELECT g.slug FROM played_artist_genres pag JOIN genres g ON g.id = pag.genre_id WHERE pag.artist_spotify_id = $1", [playedArtistID]);
    return result.rows.map(row => row.slug);
  };

  beforeEach(async () => {
    await api.post("/api/albums/create", mockReviewData, authCookie);
    await PlayedTrackModel.saveTracks([
      {
        id: "played-track",
        name: "Track",
        duration_ms: 200000,
        artists: [{ id: playedArtistID, name: "Artist" }],
        album: { id: "played-album", name: "Album", release_date: "2024-01-01", images: [], artists: [{ id: playedArtistID, name: "Artist" }] },
      },
    ]);
    const pop = await GenreModel.findBySlug("pop");
    await PlayedTrackModel.saveGenres(playedArtistID, [pop.id]);
  });

  test("stays on the artist when the last review with it drops it, and leaves the public list", async () => {
    const { album } = await (await api.get(`/api/albums/${albumID}`)).json();

    expect((await api.put(`/api/albums/${albumID}/edit`, { ...mockUpdateData, album }, authCookie)).status).toBe(200);

    expect(await genresOfPlayedArtist()).toEqual(["pop"]);
    const { genres: listed } = await (await api.get("/api/albums")).json();
    expect(listed.map((genre: Genre) => genre.slug)).not.toContain("pop");
  });

  test("stays on the artist when the last review with it is deleted", async () => {
    expect((await api.delete(`/api/albums/${albumID}`, authCookie)).status).toBe(204);

    expect(await genresOfPlayedArtist()).toEqual(["pop"]);
  });
});

test("genre filter is kept when a search term is also present", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);
  await createSecondAlbum(["rock"]);

  const res = await api.get(`/api/albums?genres=${encodeURIComponent("pop")}&search=${encodeURIComponent("Midnight")}`, authCookie);
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.albums).toHaveLength(0);
  expect(body.totalCount).toBe(0);

  const popOnly = await (await api.get(`/api/albums?genres=${encodeURIComponent("pop")}`, authCookie)).json();
  expect(popOnly.albums).toHaveLength(1);
  expect(popOnly.albums[0]).toHaveProperty("spotifyID", mockReviewData.album.id);
  expect(popOnly.totalCount).toBe(1);
});
