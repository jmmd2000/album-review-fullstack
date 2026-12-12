import { closeDatabase, query } from "@/db/client";
import { mockReviewData, mockUpdateData } from "./constants";
import type { DisplayAlbum, ReviewedAlbum, ReviewedArtist, ReviewedTrack } from "@shared/types";
import { beforeAll, beforeEach, afterEach, afterAll, test, expect, vi } from "vitest";
import { resetTables } from "./testUtils";
import { ArtistModel } from "../api/models/Artist";
import { AlbumModel } from "../api/models/Album";
import { api } from "./apiRequest";
import { adminCookie } from "./adminCookie";

const authCookie = adminCookie();

// Suppress duplicate-key console errors during tests
beforeAll(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

beforeEach(async () => {
  await resetTables(query);
});

afterEach(async () => {
  await resetTables(query);
});

afterAll(async () => {
  await closeDatabase();
});

test("POST /api/albums/create - should create a new album review", async () => {
  const res = await api.post("/api/albums/create", mockReviewData, authCookie);
  expect(res.status).toBe(201);
  expect(await res.json()).toHaveProperty("spotifyID", "0JGOiO34nwfUdDrD612dOp");
});

test("GET /api/albums/:albumID - should return a review for a given album", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);

  const res = await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie);
  expect(res.status).toBe(200);

  const returned: {
    album: ReviewedAlbum;
    artists: ReviewedArtist[];
    tracks: ReviewedTrack[];
  } = await res.json();

  expect(returned.album).toHaveProperty("spotifyID");
  expect(returned.album).toHaveProperty("name");
  expect(returned.artists[0]).toHaveProperty("totalScore");
  expect(returned.tracks[0]).toHaveProperty("rating");
});

test("GET /api/albums - should return all album reviews", async () => {
  expect((await api.post("/api/albums/create", mockReviewData, authCookie)).status).toBe(201);
  // Track IDs are unique, so the second album rates no tracks rather than reusing the first album's
  const second = await api.post("/api/albums/create", { ...mockReviewData, album: { ...mockReviewData.album, id: "7fRrTyKvE4Skh93v97gtcU" }, ratedTracks: [] }, authCookie);
  expect(second.status).toBe(201);

  const res = await api.get("/api/albums", authCookie);
  expect(res.status).toBe(200);

  const { albums }: { albums: DisplayAlbum[] } = await res.json();
  expect(albums.map(album => album.spotifyID).sort()).toEqual(["0JGOiO34nwfUdDrD612dOp", "7fRrTyKvE4Skh93v97gtcU"]);
  expect(Array.isArray(albums[0].imageURLs)).toBe(true);
});

test("PUT /api/albums/:albumID/edit - should update album review", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);

  const created = await (await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie)).json();
  mockUpdateData.album = created.album;

  const updateRes = await api.put("/api/albums/0JGOiO34nwfUdDrD612dOp/edit", mockUpdateData, authCookie);
  expect(updateRes.status).toBe(200);

  const updated = await (await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie)).json();
  expect(updated.album.reviewScore).toBe(90);
  expect(updated.album.reviewContent).toBe(mockUpdateData.reviewContent);
}, 15000);

test("a review's bonus is saved and added to the score from the tracks", async () => {
  expect((await api.post("/api/albums/create", { ...mockReviewData, bonus: 2.5 }, authCookie)).status).toBe(201);

  const created: { album: ReviewedAlbum } = await (await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie)).json();
  expect(created.album.bonus).toBe(2.5);
  expect(created.album.finalScore).toBe(Math.ceil(created.album.reviewScore + 2.5));

  const updateRes = await api.put("/api/albums/0JGOiO34nwfUdDrD612dOp/edit", { ...mockUpdateData, album: created.album, bonus: -1.2 }, authCookie);
  expect(updateRes.status).toBe(200);

  const updated: { album: ReviewedAlbum } = await (await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie)).json();
  expect(updated.album.bonus).toBeCloseTo(-1.2);
  // The edit's tracks give 90
  expect(updated.album.finalScore).toBe(89);
}, 15000);

test("a bonus outside -5 to +5 is refused", async () => {
  const res = await api.post("/api/albums/create", { ...mockReviewData, bonus: 5.5 }, authCookie);

  expect(res.status).toBe(400);
  expect((await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie)).status).toBe(404);
});

test("POST /api/albums/create - should persist per-artist score flags", async () => {
  const collabData = JSON.parse(JSON.stringify(mockReviewData));
  collabData.album = {
    ...mockReviewData.album,
    id: "collab_album_1",
    artists: [
      mockReviewData.album.artists[0],
      {
        external_urls: { spotify: "https://open.spotify.com/artist/collab_artist_2" },
        href: "https://api.spotify.com/v1/artists/collab_artist_2",
        id: "collab_artist_2",
        name: "Collab Artist 2",
        type: "artist",
        uri: "spotify:artist:collab_artist_2",
      },
    ],
  };
  collabData.selectedArtistIDs = [mockReviewData.album.artists[0].id, "collab_artist_2"];
  collabData.scoreArtistIDs = [];

  const res = await api.post("/api/albums/create", collabData, authCookie);
  expect(res.status).toBe(201);

  const links = await query("SELECT artist_spotify_id, affects_score FROM album_artists WHERE album_spotify_id = $1 ORDER BY artist_spotify_id", ["collab_album_1"]);
  expect(links.rowCount).toBe(2);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- A raw SQL query returns untyped rows
  expect(links.rows.every((row: any) => row.affects_score === false)).toBe(true);
});

test("GET /api/albums/:albumID - returns the reviewed albums the review links to, and skips links to albums that aren't reviewed", async () => {
  const reviewContent = "Better than {album:0JGOiO34nwfUdDrD612dOp}itself{album}, unlike {album:unreviewedAlbumNumber1}that one{album}.";
  await api.post("/api/albums/create", { ...mockReviewData, reviewContent }, authCookie);

  const res = await api.get("/api/albums/0JGOiO34nwfUdDrD612dOp", authCookie);
  const { linkedAlbums } = await res.json();

  expect(linkedAlbums).toHaveLength(1);
  expect(linkedAlbums[0]).toMatchObject({ spotifyID: "0JGOiO34nwfUdDrD612dOp", name: mockReviewData.album.name });
  expect(linkedAlbums[0]).toHaveProperty("finalScore");
  expect(linkedAlbums[0]).toHaveProperty("imageURLs");
});

test("GET /api/albums/:albumID - returns 404 for an unknown album", async () => {
  const res = await api.get("/api/albums/unknownAlbumSpotifyID1", authCookie);
  expect(res.status).toBe(404);
});

test("GET /api/albums/:albumID - returns 404 for a malformed id", async () => {
  for (const albumID of ["..%2Fstats", "short", "unknownAlbumSpotifyID1-"]) {
    const res = await api.get(`/api/albums/${albumID}`, authCookie);
    expect(res.status).toBe(404);
    expect((await res.json()).message).toBe("Album not found.");
  }
});

test("POST /api/albums/create - a mid-flight failure rolls the whole review back", async () => {
  // Force a failure at the end of the create transaction. refreshArtists calls
  // updateArtist last, so by then the album, tracks, genres and artist links have
  // all been created. The whole write must roll back together.
  const spy = vi.spyOn(ArtistModel, "updateArtist").mockRejectedValueOnce(new Error("forced mid-transaction failure"));

  const res = await api.post("/api/albums/create", mockReviewData, authCookie);
  expect(res.status).toBe(500);

  // None of the review's rows should have persisted.
  const albums = await query("SELECT 1 FROM reviewed_albums WHERE spotify_id = $1", [mockReviewData.album.id]);
  expect(albums.rowCount).toBe(0);

  const tracks = await query("SELECT 1 FROM reviewed_tracks WHERE album_spotify_id = $1", [mockReviewData.album.id]);
  expect(tracks.rowCount).toBe(0);

  const artistLinks = await query("SELECT 1 FROM album_artists WHERE album_spotify_id = $1", [mockReviewData.album.id]);
  expect(artistLinks.rowCount).toBe(0);

  const genreLinks = await query("SELECT 1 FROM album_genres WHERE album_spotify_id = $1", [mockReviewData.album.id]);
  expect(genreLinks.rowCount).toBe(0);

  const artists = await query("SELECT 1 FROM reviewed_artists WHERE spotify_id = $1", [mockReviewData.album.artists[0].id]);
  expect(artists.rowCount).toBe(0);

  spy.mockRestore();
});

test("PUT /api/albums/:albumID/edit - a failed save leaves no new artist behind", async () => {
  await api.post("/api/albums/create", mockReviewData, authCookie);
  const created = await (await api.get(`/api/albums/${mockReviewData.album.id}`, authCookie)).json();

  const addedArtist = { spotifyID: "0C8ZW7ezQVs4URX5aX7Kqx", name: "Added Artist", imageURLs: [] };
  const albumArtists = [...created.album.albumArtists, addedArtist];
  const update = {
    ...mockUpdateData,
    album: { ...created.album, albumArtists },
    selectedArtistIDs: albumArtists.map(artist => artist.spotifyID),
  };
  const spy = vi.spyOn(AlbumModel, "updateAlbum").mockRejectedValueOnce(new Error("forced album write failure"));

  const res = await api.put(`/api/albums/${mockReviewData.album.id}/edit`, update, authCookie);
  expect(res.status).toBe(500);

  const artists = await query("SELECT 1 FROM reviewed_artists WHERE spotify_id = $1", [addedArtist.spotifyID]);
  expect(artists.rowCount).toBe(0);

  spy.mockRestore();
});

test("a review saves which tracks are its best and worst", async () => {
  const [first, second, third] = mockReviewData.ratedTracks;
  const ratedTracks = mockReviewData.ratedTracks.map(track => {
    if (track === first || track === second) return { ...track, pick: "best" };
    if (track === third) return { ...track, pick: "worst" };
    return track;
  });
  const create = await api.post("/api/albums/create", { ...mockReviewData, ratedTracks }, authCookie);
  expect(create.status).toBe(201);

  const { tracks } = await (await api.get(`/api/albums/${mockReviewData.album.id}`)).json();
  const picks = tracks.filter((track: ReviewedTrack) => track.pick !== null).map((track: ReviewedTrack) => [track.spotifyID, track.pick]);
  expect(picks).toEqual([
    [first.spotifyID, "best"],
    [second.spotifyID, "best"],
    [third.spotifyID, "worst"],
  ]);
});

test("editing a review changes and clears track picks", async () => {
  const [first, second] = mockReviewData.ratedTracks;
  const ratedTracks = mockReviewData.ratedTracks.map(track => (track === first ? { ...track, pick: "best" } : track));
  await api.post("/api/albums/create", { ...mockReviewData, ratedTracks }, authCookie);

  const editedTracks = mockReviewData.ratedTracks.map(track => (track === second ? { ...track, pick: "worst" } : track));
  const edit = await api.put(`/api/albums/${mockReviewData.album.id}/edit`, { ...mockReviewData, ratedTracks: editedTracks }, authCookie);
  expect(edit.status).toBe(200);

  const { tracks } = await (await api.get(`/api/albums/${mockReviewData.album.id}`)).json();
  const picks = tracks.filter((track: ReviewedTrack) => track.pick !== null).map((track: ReviewedTrack) => [track.spotifyID, track.pick]);
  expect(picks).toEqual([[second.spotifyID, "worst"]]);
});
