import { it } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { person, owner, testServer, type PagePerson } from "@earendil-works/pi-roam/v1/testing";
import { GitHubPreview } from "../../preview.ts";

it("only the owner can fetch a discussion using the local gh account", async (t) => {
	const profile = await mkdtemp(join(tmpdir(), "inbox-preview-"));
	const { PATH, PI_CODING_AGENT_DIR } = process.env;
	process.env.PI_CODING_AGENT_DIR = profile;
	process.env.PATH = `${profile}:${PATH}`;
	t.after(async () => {
		process.env.PATH = PATH;
		if (PI_CODING_AGENT_DIR === undefined) delete process.env.PI_CODING_AGENT_DIR;
		else process.env.PI_CODING_AGENT_DIR = PI_CODING_AGENT_DIR;
		await rm(profile, { recursive: true, force: true });
	});
	await writeFile(
		join(profile, "gh"),
		`#!/bin/sh
case "$4" in
 repos/example/team/issues/7) echo '[{"state":"open","assignees":[{"login":"sue"}],"title":"test","body":"only the owner"}]' ;;
 repos/example/team/issues/7/comments*) echo '[[]]' ;;
 *) exit 1 ;;
esac\n`,
		{ mode: 0o700 },
	);
	const server = await testServer({ plugins: [new URL("../..", import.meta.url).pathname] }, context);
	t.after(() => server.close(context));
	const pi = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
	const ann = await owner(server, context);
	const ben = await person(server, { name: "Ben", in: [pi] }, context);
	const read = async (who: PagePerson, url = "https://github.com/example/team/issues/7") =>
		(await server.client(who, context)).root(
			async (ctx) => (await ctx.get(GitHubPreview, {})).readWithPeople({ url }, ctx),
			context,
		);
	const { thread: full } = await read(ann);
	assert.equal(full.body, "only the owner");
	assert.deepEqual(full.assignees, ["sue"]);
	const old = await (
		await server.client(ann, context)
	).root(
		async (ctx) => (await ctx.get(GitHubPreview, {})).read({ url: "https://github.com/example/team/issues/7" }, ctx),
		context,
	);
	assert.equal(old.body, full.body);
	assert.ok(!("assignees" in old));
	await assert.rejects(read(ben));
	await assert.rejects(read(ann, "https://github.com/example/team/pull/7/files"));
});
