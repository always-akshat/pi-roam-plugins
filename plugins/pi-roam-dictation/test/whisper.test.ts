import { it } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Whisper } from "../recognize/whisper.ts";

it(
	"stops while loading and ignores a late exit from the previous server",
	{ skip: process.platform === "win32", timeout: 10000 },
	async () => {
		const folder = await mkdtemp(join(tmpdir(), "whisper-life-"));
		const path = process.env.PATH;
		const whisper = new Whisper(folder);
		try {
			await writeFile(
				join(folder, "whisper-server"),
				`#!/usr/bin/env node
const fs=require('node:fs');const root=process.argv[3];const log=root+'/started';const first=!fs.existsSync(log);
process.on('SIGTERM',()=>{fs.appendFileSync(root+'/stopped',process.pid+'\\n');setTimeout(()=>process.exit(),first?450:0)});
fs.appendFileSync(log,process.pid+'\\n');setTimeout(()=>process.exit(),7000);
if(!first)require('node:http').createServer((req,res)=>{req.resume();res.end(JSON.stringify({text:String(process.pid)}))}).listen(Number(process.argv.at(-1)),'127.0.0.1');`,
				{ mode: 0o700 },
			);
			process.env.PATH = folder + ":" + path;
			const wait = async (file: string) => {
				for (let i = 0; i < 100; i++) {
					const s = await readFile(join(folder, file), "utf8").catch(() => "");
					if (s) return s;
					await sleep(20);
				}
				return assert.fail("timeout: " + file);
			};
			whisper.warm();
			const first = await wait("started");
			whisper.stop();
			assert.equal(await wait("stopped"), first);
			const say = () => whisper.transcribe(Buffer.alloc(2), 1, "");
			const id = await say();
			await sleep(600);
			assert.equal(await say(), id);
			assert.equal((await wait("started")).trim().split("\n").length, 2);
		} finally {
			whisper.stop();
			if (path === undefined) delete process.env.PATH;
			else process.env.PATH = path;
			await sleep(100);
			await rm(folder, { recursive: true, force: true });
		}
	},
);
