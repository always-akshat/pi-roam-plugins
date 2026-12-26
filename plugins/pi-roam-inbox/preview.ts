import { arr, bool, evolve, int, method, obj, oneOf, opt, Server, type Static, str } from "@earendil-works/pi-roam/v1";
import { inboxPlugin } from "./plugin.ts";
import { threadPath } from "./brief/github-thread.ts";

export function previewURL(input: string) {
	const url = input.trim().split(/[?#]/, 1)[0].replace(/\/$/, "");
	const path = threadPath(url);
	if (!path || path.number.startsWith("0")) return undefined;
	const canonical = `https://github.com/${path.repo.slice(6)}/${path.pull ? "pull" : "issues"}/${path.number}`;
	return canonical === url ? canonical : undefined;
}
export function previewLabel(url: string) {
	const path = threadPath(url);
	return path ? `${path.repo.slice(6)} · ${path.pull ? "PR" : "Issue"} #${path.number}` : "GitHub";
}
const fields = {
	url: str(),
	title: str(),
	author: str(),
	body: str(),
	state: oneOf("open", "closed", "merged"),
	draft: bool(),
	conversation: arr(
		obj({ by: str(), at: str(), said: str(), review: opt(str()), link: opt(str()), editedAt: opt(str()) }),
	),
};
const DiscussionV1 = obj(fields);
const Discussion = obj({ ...fields, assignees: arr(str()), reviewers: arr(str()) });
export type Discussion = Static<typeof Discussion>;
const request = obj({ url: str({ max: 2048 }) });
export const GitHubPreviewV1 = inboxPlugin.remote("github-preview", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: { read: method(request, DiscussionV1) },
});

export const GitHubPreview = evolve(GitHubPreviewV1, (edit) =>
	edit.addMethod(
		"readWithPeople",
		obj({ url: str({ max: 2048 }), refresh: opt(bool()) }),
		obj({ thread: Discussion, fetchedAt: int() }),
	),
);
