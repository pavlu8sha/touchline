import test from "node:test";
import assert from "node:assert/strict";
import {
  youtube,
  seconds,
  clock,
  digest,
  episode,
  review,
  sorted,
} from "../src/review.ts";
import { validate, fresh } from "../src/data.ts";
const id = "dQw4w9WgXcQ";
test("youtube links in common forms", () => {
  for (const url of [
    id,
    "https://www.youtube.com/watch?v=" + id,
    "youtube.com/watch?feature=share&v=" + id,
    "https://m.youtube.com/watch?v=" + id + "&t=90",
    "https://youtu.be/" + id + "?si=abc",
    "https://www.youtube.com/shorts/" + id,
    "https://www.youtube.com/live/" + id + "?feature=share",
    "https://www.youtube-nocookie.com/embed/" + id,
  ])
    assert.equal(youtube(url)?.video, id, url);
  assert.equal(youtube("https://youtu.be/" + id + "?t=1m30s")?.start, 90);
  for (const bad of [
    "",
    "https://vimeo.com/123",
    "https://youtube.com.evil.example/watch?v=" + id,
    "javascript:alert(1)",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/channel/UC123",
  ])
    assert.equal(youtube(bad), null, bad);
});
test("time parsing and formatting round-trip", () => {
  assert.equal(seconds("75"), 75);
  assert.equal(seconds("1:15"), 75);
  assert.equal(seconds("1:02:03"), 3723);
  assert.equal(seconds("1h2m3s"), 3723);
  assert.equal(seconds("abc"), null);
  assert.equal(clock(75), "1:15");
  assert.equal(clock(3723), "1:02:03");
  assert.deepEqual(episode({ id: "a", at: 3, tag: 0, note: "" }), {
    from: 0,
    to: 11,
  });
});
test("reviews keep only links and notes and survive backup", () => {
  const r = review.parse({
    id: "r1",
    title: "U12 vs Dinamo",
    team: "U12",
    date: "2026-12-20",
    source: { kind: "youtube", video: id },
    marks: [
      { id: "b", at: 125, tag: 1, note: "Late press" },
      { id: "a", at: 30, tag: 0, note: "Switch of play" },
    ],
    summary: "Press as a unit",
  });
  assert.deepEqual(
    sorted(r.marks).map((m) => m.id),
    ["a", "b"],
  );
  const text = digest(r, (s) => s.split("|")[1]);
  assert.match(
    text,
    /^Press as a unit\n0:30 · Good · Switch of play · https:\/\/youtu\.be\/dQw4w9WgXcQ\?t=30\n2:05 · Mistake/,
  );
  assert.equal(digest(r, (s) => s, 1).split("\n").length, 2);
  const data = { ...fresh(), reviews: [r] };
  assert.deepEqual(validate(JSON.parse(JSON.stringify(data))), data);
  assert.throws(() => validate({ ...data, reviews: [r, r] }));
  assert.throws(() =>
    validate({
      ...data,
      reviews: [{ ...r, source: { kind: "youtube", video: "<script>" } }],
    }),
  );
  const file = {
    ...r,
    id: "r2",
    source: { kind: "file", name: "match.mp4", size: 1024 },
  };
  assert.equal(digest(file, (s) => s).includes("youtu"), false);
});
