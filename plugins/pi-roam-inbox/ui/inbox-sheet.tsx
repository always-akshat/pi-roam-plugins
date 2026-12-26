import { idOf, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	RowNote,
	SearchField,
	SheetFrame,
	useMessages,
	useMe,
	useThing,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { InboxKind } from "../contract.ts";
import { messages } from "../i18n/messages.ts";
import { previewLabel, previewURL } from "../preview.ts";
import { AddItem } from "./add-item.tsx";
import { Briefs } from "./briefs.tsx";
import styles from "./inbox.module.css";
import { ItemRow } from "./item-row.tsx";
import { ReaderRow } from "./reader-row.tsx";

const INFO = ["info"] as const;
const SHOWN = ["items", "link", "digest", "waiting", "reader"] as const;

export function InboxSheet({ onClose }: { readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	return (
		<SheetFrame onClose={onClose} title={t("title")}>
			<div className={styles.sheet} data-inbox="">
				<RowNote>{t("intro")}</RowNote>
				{pi.kind === "ready" ? <Inbox workspace={pi.held.data.info.workspace} /> : null}
			</div>
		</SheetFrame>
	);
}

function Inbox({ workspace }: { readonly workspace: WorkspaceId }) {
	const { t } = useMessages(messages);
	const me = useMe();
	const owner = me?.kind === "person" && me.owner;
	const [query, setQuery] = useState("");
	const list = useThings(workspace, { kind: InboxKind });
	const row = list.kind === "ready" ? list.rows[0] : undefined;
	const hold = useThing(InboxKind, workspace, row === undefined ? undefined : idOf(InboxKind, row), SHOWN);
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (hold.kind !== "ready") return <RowNote>{t("connecting")}</RowNote>;
	const { items, link, digest: briefs, waiting, reader } = hold.held.data;
	const target = owner ? previewURL(query) : undefined;
	const words = query.trim().toLowerCase();
	const read = new Set(briefs.map(({ brief }) => brief.url));
	const unread = items.filter(({ url }) => !read.has(url.split(/[?#]/)[0]?.replace(/\/+$/, "") ?? url));
	const found = unread.filter(({ title, subject, source }) =>
		`${title} ${subject} ${source}`.toLowerCase().includes(words),
	);
	const foundBriefs = briefs.filter(({ brief: { title, repo, who, todo, because } }) =>
		`${title} ${repo} ${who} ${todo} ${because}`.toLowerCase().includes(words),
	);
	const some = items.length + briefs.length > 0;
	return (
		<>
			<ReaderRow edit={hold.held.can.add} reader={reader} waiting={waiting} workspace={workspace} />
			<AddItem add={hold.held.can.add} online={link === "connected"} />
			{link === "connected" ? null : <RowNote>{t(link)}</RowNote>}
			{(some || owner) && (
				<SearchField
					autoFocus={false}
					onChange={setQuery}
					placeholder={t(owner ? "previewSearch" : "search")}
					value={query}
				/>
			)}
			{target ? (
				<a href={query.trim()} rel="noreferrer" target="_blank">
					{t("previewOpen")} · {previewLabel(target)}
				</a>
			) : !some ? (
				<RowNote>{t("empty")}</RowNote>
			) : found.length + foundBriefs.length === 0 ? (
				<RowNote>{t("noneFound")}</RowNote>
			) : null}
			<Briefs briefs={foundBriefs} searching={!!words} />
			{found.length === 0 || briefs.length === 0 ? null : <h3 className={styles.heading}>{t("notSorted")}</h3>}
			<ul className={styles.items}>
				{found.map((item) => (
					<ItemRow item={item} key={item.seq} />
				))}
			</ul>
		</>
	);
}
