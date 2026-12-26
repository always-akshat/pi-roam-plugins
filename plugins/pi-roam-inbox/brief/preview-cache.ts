import type { Discussion } from "../preview.ts";

const lifetime = 5 * 60_000;
const capacity = 32;
type Snapshot = { thread: Discussion; fetchedAt: number };
export class PreviewCache {
	readonly #entries = new Map<string, Promise<Snapshot>>();
	readonly #fetchThread: (url: string) => Promise<Discussion>;
	constructor(fetchThread: (url: string) => Promise<Discussion>) {
		this.#fetchThread = fetchThread;
	}
	read(person: string, url: string, refresh = false) {
		const key = `${person}:${url.toLowerCase()}`;
		const existing = this.#entries.get(key);
		if (existing && !refresh) return existing;
		const pending = this.#fetchThread(url).then((thread) => ({ thread, fetchedAt: Date.now() }));
		const forget = () => {
			if (this.#entries.get(key) === pending) this.#entries.delete(key);
		};
		this.#entries.delete(key);
		this.#entries.set(key, pending);
		if (this.#entries.size > capacity) {
			const oldest = this.#entries.keys().next().value;
			if (oldest) this.#entries.delete(oldest);
		}
		void pending.then(() => {
			setTimeout(forget, lifetime).unref();
		}, forget);
		return pending;
	}
}
