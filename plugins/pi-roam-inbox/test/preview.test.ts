import assert from "node:assert/strict";
import { it } from "node:test";
import { GitHubPreviewV1, previewURL, previewLabel } from "../preview.ts";
import { discussion } from "../brief/discussion.ts";

const issue = "https://github.com/example/team/issues/7";
it("previews only GitHub issue and PR pages, stripping tracking and comment fragments", () => {
	assert.equal(previewURL(`${issue}/?tab=abc#issuecomment-44`), issue);
	assert.equal(previewLabel(issue), "example/team · Issue #7");
	for (const other of [
		"https://github.com/example/team/pull/7/files",
		"https://github.com/../team/issues/7",
		"https://github.com@other.test/x/y/issues/7",
		"https://github.com/example/team/issues/7;command",
		issue + "/labels",
		"http://github.com/a/b/issues/1",
	])
		assert.equal(previewURL(other), undefined);
});
it("reads an issue without a model, timeline or duplicate metadata fetch", async () => {
	const calls: string[] = [];
	const body = "字".repeat(40000);
	const r = await discussion(issue, async (key) => {
		calls.push(key);
		return key.endsWith("/7") ? [{ title: "one", body, state: "open" }] : [];
	});
	assert.equal(r.body, body);
	assert.deepEqual(calls, ["repos/example/team/issues/7", "repos/example/team/issues/7/comments?per_page=100"]);
});
it("shows reviews and line comments for PRs linked through the issue URL", async () => {
	const r = await discussion(issue, async (key) => {
		if (key.endsWith("/issues/7")) return [{ pull_request: {}, state: "closed" }];
		if (key.endsWith("/pulls/7")) return [{ merged: true }];
		if (key.includes("reviews")) return [{ state: "APPROVED", submitted_at: "2026-01-01" }];
		return [{ body: key.includes("pulls") ? "inline" : "general", created_at: "2026-01-02" }];
	});
	assert.equal(r.state, "merged");
	assert.equal(r.url, "https://github.com/example/team/pull/7");
	assert.deepEqual(
		r.conversation.map((c) => c.review || c.said),
		["APPROVED", "general", "inline"],
	);
});

it("retains the first preview contract", () => assert.equal(GitHubPreviewV1.fingerprint, "9d4d56de1b0d4355"));
it("keeps assignees and current review requests separate from submitted reviews", async () => {
	const r = await discussion(issue.replace("/issues/", "/pull/"), async (key) => {
		if (key.endsWith("/issues/7")) return [{ assignees: [{ login: "ann" }, { login: "bob" }] }];
		if (key.endsWith("/pulls/7"))
			return [{ requested_reviewers: [{ login: "sam" }], requested_teams: [{ slug: "ops" }] }];
		if (key.includes("reviews")) return [{ user: { login: "eve" }, state: "APPROVED" }];
		return [];
	});
	assert.deepEqual(r.assignees, ["ann", "bob"]);
	assert.deepEqual(r.reviewers, ["sam", "team ops"]);
	assert.equal(r.conversation[0]?.by, "eve");
});
