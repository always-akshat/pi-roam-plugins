import { Button } from "@earendil-works/elanor-react";
import { defineFacet, Translations, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { createPortal, pageHold, SheetFrame, useMessages, useSheet } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf, reasonOf } from "@earendil-works/pi-roam/v1/web/sessions";
import { Fragment, useEffect, useState } from "react";
import { Avatar } from "./avatar.tsx";
import { useChoices, type Picked } from "./choices.ts";
import { avatars } from "./contract.ts";
import { companionPlugin } from "./plugin.ts";
import { messages } from "./messages.ts";
import { useLinksInRail } from "./rail.ts";
import styles from "./companion.module.css";
type Target = { id: WorkspaceId; name: string };
const sheetName = "geminixiang.companion.avatar";
export default defineFacet((_host, self) => {
	let show: ((target: Target) => void) | undefined;
	self.contribute(Translations, messages.translations);
	self.contribute(CodingRailActions, [
		{
			id: companionPlugin.id("choose"),
			title: messages.message("title"),
			order: 72,
			appliesTo: (row) =>
				row.kind === "workspace" && row.workspaceKind === SessionWorkspace.name && row.presence.kind === "present",
			run: async (row) => {
				if (row.kind === "workspace") requestAnimationFrame(() => show?.({ id: row.workspace, name: row.name }));
			},
		},
	]);
	pageHold(self, function Companion() {
		const { t } = useMessages(messages);
		const { picks, ready, save } = useChoices();
		const sheet = useSheet();
		const [target, setTarget] = useState<Target>();
		const links = useLinksInRail(picks.size > 0);
		function open(value: Target) {
			setTarget(value);
			sheet.open(sheetName);
		}
		useEffect(() => {
			show = open;
			return () => {
				show = undefined;
			};
		});
		return (
			<>
				{links.map((link, index) => {
					const id = link.dataset.codingRow;
					const choice = id ? picks.get(id) : undefined;
					const line = link.parentElement;
					const label = link.querySelector("[data-coding-row-name]")?.parentElement;
					if (!choice || !line || !label) return null;
					const { row, avatar } = choice;
					const status = markOf(row);
					return (
						<Fragment key={row.row + ":" + index}>
							{createPortal(
								<button
									type="button"
									className={styles.portrait}
									data-companion-avatar={avatar}
									aria-label={t("open", row.name)}
									title={t("open", row.name)}
									onClick={() => open({ id: choice.id, name: row.name })}
								>
									<Avatar kind={avatar} />
								</button>,
								line,
							)}
							{status !== "idle" && createPortal(<span className={styles.status}>{t(status)}</span>, label)}
						</Fragment>
					);
				})}
				{target && sheet.isOpen(sheetName) && (
					<Profile
						key={target.id}
						name={target.name}
						choice={picks.get(target.id)}
						ready={ready}
						close={() => sheet.close()}
						save={(kind) => save(target.id, kind)}
					/>
				)}
			</>
		);
	});
});
function Profile({
	name,
	choice,
	ready,
	close,
	save,
}: {
	name: string;
	choice: Picked | undefined;
	ready: boolean;
	close: () => void;
	save: (kind: string | null) => Promise<void>;
}) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState<string>();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const active = draft ?? choice?.avatar ?? avatars[0];
	const row = choice?.row;
	const status = row ? markOf(row) : undefined;
	async function commit(value: string | null) {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			await save(value);
			close();
		} catch (e) {
			setError(String(e));
			setBusy(false);
		}
	}
	return (
		<SheetFrame title={t("title")} onClose={close}>
			<div className={styles.panel} data-companion-sheet="">
				<Avatar kind={active} size={74} />
				<strong>{row?.name ?? name}</strong>
				{row && status && (
					<div className={styles.details}>
						{t(status)}
						{row.touchedAt ? ` · ${t("recent")} ${new Date(row.touchedAt).toLocaleString()}` : null}
						{status === "failed" && <div>{reasonOf(row)}</div>}
					</div>
				)}
				<div className={styles.options}>
					{avatars.map((kind) => (
						<button
							type="button"
							key={kind}
							aria-label={t(kind)}
							title={t(kind)}
							aria-pressed={active === kind}
							disabled={busy || !ready}
							onClick={() => setDraft(kind)}
						>
							<Avatar kind={kind} size={38} />
						</button>
					))}
				</div>
				<div className={styles.details}>{ready ? t("choose") : t("unable")}</div>
				{error && <div role="alert">{error}</div>}
				<div className={styles.actions}>
					{choice && (
						<Button hierarchy="tertiary" disabled={busy || !ready} onClick={() => commit(null)}>
							{t("remove")}
						</Button>
					)}
					<Button disabled={!ready || busy || active === choice?.avatar} onClick={() => commit(active)}>
						{t("save")}
					</Button>
				</div>
			</div>
		</SheetFrame>
	);
}
