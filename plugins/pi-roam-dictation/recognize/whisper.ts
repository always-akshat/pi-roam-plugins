import { spawn } from "node:child_process";
import { access, constants } from "node:fs/promises";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import path from "node:path";

const FOLDERS = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"];
const IDLE_MS = 10 * 60_000;
const START_MS = 60_000;
const ANSWER_MS = 60_000;

const WHOLE_CONTEXT = 1_500;
const CONTEXT_PER_SECOND = 50;
const SHORT_SECONDS = 3;
const SPARE_SECONDS = 3;

export const contextFor = (seconds: number) =>
	seconds < SHORT_SECONDS
		? WHOLE_CONTEXT
		: Math.min(WHOLE_CONTEXT, Math.ceil((seconds + SPARE_SECONDS) * CONTEXT_PER_SECOND));

type Running = { readonly address: string; readonly signal: AbortSignal };

export async function whisperProgram(): Promise<string | undefined> {
	const folders = [...(process.env.PATH ?? "").split(path.delimiter), ...FOLDERS].filter((folder) => folder !== "");
	for (const folder of folders) {
		const file = path.join(folder, "whisper-server");
		if (
			await access(file, constants.X_OK).then(
				() => true,
				() => false,
			)
		)
			return file;
	}
	return undefined;
}

export class Whisper {
	readonly #model: string;
	#running: Promise<Running> | undefined;
	#controller: AbortController | undefined;
	#idle: NodeJS.Timeout | undefined;
	#busy = 0;

	constructor(model: string) {
		this.#model = model;
	}

	warm(): void {
		clearTimeout(this.#idle);
		(this.#running ??= this.#start()).catch(() => {});
		if (this.#busy === 0) this.#rest();
	}

	#rest(): void {
		clearTimeout(this.#idle);
		this.#idle = setTimeout(() => this.stop(), IDLE_MS).unref();
	}

	async transcribe(wav: Buffer, seconds: number, prompt: string): Promise<string> {
		clearTimeout(this.#idle);
		this.#busy++;
		try {
			const { address, signal } = await (this.#running ??= this.#start());
			const form = new FormData();
			form.set("file", new Blob([new Uint8Array(wav)]), "speech.wav");
			form.set("response_format", "json");
			form.set("temperature", "0");
			form.set("audio_ctx", String(contextFor(seconds)));
			if (prompt !== "") form.set("prompt", prompt);
			const answer = await fetch(address, {
				method: "POST",
				body: form,
				signal: AbortSignal.any([signal, AbortSignal.timeout(ANSWER_MS)]),
			});
			const said: unknown = await answer.json();
			if (
				!answer.ok ||
				typeof said !== "object" ||
				said === null ||
				!("text" in said) ||
				typeof said.text !== "string"
			)
				throw new Error(`whisper-server answered ${answer.status}`);
			return said.text;
		} finally {
			this.#busy--;
			if (this.#busy === 0) this.#rest();
		}
	}

	stop(): void {
		clearTimeout(this.#idle);
		this.#running = undefined;
		this.#controller?.abort();
		this.#controller = undefined;
	}
	async #start(): Promise<Running> {
		const controller = new AbortController();
		this.#controller = controller;
		const { signal } = controller;
		const release = () => {
			if (this.#controller === controller) {
				this.#running = undefined;
				this.#controller = undefined;
			}
			controller.abort();
		};
		try {
			const program = await whisperProgram();
			if (program === undefined) throw new Error("whisper-server is not installed");
			const port = await freePort();
			signal.throwIfAborted();
			const child = spawn(program, ["-m", this.#model, "-l", "zh", "--host", "127.0.0.1", "--port", String(port)], {
				stdio: "ignore",
			});
			const kill = () => {
				if (child.exitCode === null && child.signalCode === null) child.kill();
			};
			signal.addEventListener("abort", kill, { once: true });
			child.once("error", release);
			child.once("exit", release);
			const home = `http://127.0.0.1:${port}/`;
			await answers(home, AbortSignal.any([signal, AbortSignal.timeout(START_MS)]));
			signal.throwIfAborted();
			return { address: `${home}inference`, signal };
		} catch (error) {
			release();
			throw error;
		}
	}
}
async function answers(address: string, signal: AbortSignal): Promise<void> {
	const until = Date.now() + START_MS;
	while (Date.now() < until) {
		if (
			await fetch(address, { signal }).then(
				({ ok }) => ok,
				() => false,
			)
		)
			return;
		await pause(200, undefined, { signal });
	}
	throw new Error("whisper-server did not start");
}

function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const server = createServer();
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			server.close(() =>
				typeof address === "object" && address !== null ? resolve(address.port) : reject(new Error("no free port")),
			);
		});
	});
}
