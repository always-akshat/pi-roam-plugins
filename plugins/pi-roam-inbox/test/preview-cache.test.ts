import { it } from "node:test";
import assert from "node:assert/strict";
import { PreviewCache } from "../brief/preview-cache.ts";
import type { Discussion } from "../preview.ts";
const url = "https://github.com/test/repo/issues/1";
const thread: Discussion = {
	url,
	body: "",
	title: "test",
	author: "lee",
	state: "open",
	draft: false,
	assignees: [],
	reviewers: [],
	conversation: [],
};
it("shares pending reads per owner and expires successful reads after five minutes", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	let count = 0;
	const cache = new PreviewCache(async () => ({ ...thread, title: String(++count) }));
	const first = cache.read("ann", url);
	assert.equal(first, cache.read("ann", url.toUpperCase()));
	await first;
	assert.equal((await cache.read("ben", url)).thread.title, "2");
	t.mock.timers.tick(299_999);
	assert.equal(first, cache.read("ann", url));
	t.mock.timers.tick(1);
	assert.equal((await cache.read("ann", url)).thread.title, "3");
});
it("never caches failures and keeps the newest refresh when an earlier read ends late", async () => {
	const slow = Promise.withResolvers<Discussion>();
	let n = 0;
	const cache = new PreviewCache(async () => {
		if (++n === 1) throw new Error("failed");
		return n === 2 ? slow.promise : thread;
	});
	await assert.rejects(cache.read("ann", url));
	const earlier = cache.read("ann", url);
	const latest = cache.read("ann", url, true);
	await latest;
	slow.resolve({ ...thread, title: "old" });
	await earlier;
	assert.equal(cache.read("ann", url), latest);
});
