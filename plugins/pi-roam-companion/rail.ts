import { useEffect, useState } from "react";
const selector = "[data-coding-rail] a[data-coding-row]:not([hidden])";
const row = "[data-coding-row]";
function includesRow(node: Node) {
	return node instanceof Element && (node.matches(row) || node.querySelector(row) !== null);
}
export function useLinksInRail(enabled: boolean) {
	const [links, setLinks] = useState<readonly HTMLAnchorElement[]>([]);
	useEffect(() => {
		if (!enabled) {
			const clear = requestAnimationFrame(() => setLinks([]));
			return () => cancelAnimationFrame(clear);
		}
		let frame = 0;
		function scan() {
			frame = 0;
			const next = Array.from(document.querySelectorAll<HTMLAnchorElement>(selector));
			setLinks(next);
		}
		const observer = new MutationObserver((records) => {
			if (frame) return;
			for (const change of records) {
				if (change.target instanceof Element && change.target.closest("[data-transcript-scroller]")) continue;
				if (
					change.type === "attributes"
						? change.attributeName === "data-coding-row" ||
							(change.target instanceof Element && change.target.matches(row))
						: Array.from(change.addedNodes).some(includesRow) || Array.from(change.removedNodes).some(includesRow)
				) {
					frame = requestAnimationFrame(scan);
					break;
				}
			}
		});
		scan();
		observer.observe(document.body, {
			subtree: true,
			childList: true,
			attributeFilter: ["data-coding-row", "hidden"],
		});
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [enabled]);
	return links;
}
