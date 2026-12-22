import { test, expect, vi } from "vitest";
import type { Progress } from "@shared/types";
import { JobService, type JobEvent } from "@/api/services/JobService";
import * as errorReporting from "@/config/errorReporting";

const progress = (index: number): Progress => ({ index, total: 2, spotifyID: "jobTestArtistSpotify01", artistName: "Artist" });

const collect = async (stream: AsyncGenerator<JobEvent>): Promise<JobEvent[]> => {
  const events: JobEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
};

/** The job with this ID, which the test has just created */
function jobFor(id: string) {
  const job = JobService.get(id);
  if (!job) throw new Error(`No job with ID ${id}`);
  return job;
}

test("replays buffered events then ends with a done event", async () => {
  const id = JobService.create(async emit => {
    emit("progress", progress(1));
    emit("progress", progress(2));
  });

  const events = await collect(jobFor(id).stream(-1));

  expect(events.map(e => e.event)).toEqual(["progress", "progress", "done"]);
  expect(events.map(e => e.id)).toEqual([0, 1, 2]);
});

test("resumes after a given event id, so a reconnect gets no duplicates", async () => {
  const id = JobService.create(async emit => {
    emit("progress", progress(1));
    emit("progress", progress(2));
  });

  const events = await collect(jobFor(id).stream(0));

  // id 0 already seen, so only the second progress (id 1) and done (id 2) arrive
  expect(events.map(e => e.id)).toEqual([1, 2]);
});

test("surfaces a thrown runner error as a final fatal event and reports it", async () => {
  const report = vi.spyOn(errorReporting, "reportError").mockImplementation(() => {});
  const error = new Error("boom");
  const id = JobService.create(async () => {
    throw error;
  });

  const events = await collect(jobFor(id).stream(-1));

  expect(events.map(e => e.event)).toEqual(["fatal", "done"]);
  expect((events[0].data as { message: string }).message).toBe("boom");
  expect(report).toHaveBeenCalledWith(error);
  report.mockRestore();
});

test("closing the streams ends an open stream while its job is still running", async () => {
  let finishJob = () => {};
  const id = JobService.create(async emit => {
    emit("progress", progress(1));
    await new Promise<void>(resolve => (finishJob = resolve));
  });
  const events = collect(jobFor(id).stream(-1));

  JobService.closeStreams();

  expect((await events).map(e => e.event)).toEqual(["progress"]);
  finishJob();
});
