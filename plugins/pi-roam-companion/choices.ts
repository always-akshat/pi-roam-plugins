import { MyMarks, PI_WORKSPACE, type SelectionRow, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useSelection } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo } from "react";
import { Avatar, avatarChange, ChosenSessions } from "./contract.ts";

export type Picked = { id: WorkspaceId; avatar: string; row: SelectionRow };
const noRead = [] as const;

export function useChoices() {
	const list = useSelection(ChosenSessions, { workspace: PI_WORKSPACE, screen: "pi.page" });
	const rows = list.kind === "ready" ? list.rows : undefined;
	const more = list.kind === "ready" && list.moreAfter ? list.more : undefined;
	const paging = useAction();
	useEffect(() => {
		if (more && !paging.pending && !paging.error) void paging.run(more);
	}, [more, paging]);
	const picks = useMemo((): ReadonlyMap<string, Picked> => {
		const result = new Map<string, Picked>();
		for (const row of rows ?? []) {
			const avatar = row.marks[Avatar.name];
			if (typeof avatar === "string" && avatar) result.set(row.row, { id: row.row, avatar, row });
		}
		return result;
	}, [rows]);
	const marks = useHeld(MyMarks, {}, noRead);
	const held = marks.kind === "ready" ? marks.held : undefined;
	const writing = useAction(held);
	const save = useCallback(
		async (workspace: WorkspaceId, avatar: string | null) => {
			if (!held) throw new Error("Avatar choices are unavailable");
			const result = await writing.overlap((context) => held.plain.set(avatarChange(workspace, avatar), context));
			if (result.kind === "failed") throw new Error(result.error);
		},
		[held, writing],
	);
	return { picks, ready: !!held && !!rows && !more, save };
}
