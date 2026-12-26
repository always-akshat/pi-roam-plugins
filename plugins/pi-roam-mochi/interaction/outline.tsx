import { createPortal } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState, useId } from "react";
import css from "./outline.module.css";

const scroller = "[data-transcript-scroller]";
const anchors = '[data-transcript-user="own"]';
const keys = new WeakMap<HTMLElement, number>();
let nextKey = 1;
function keyOf(el: HTMLElement) {
	const key = keys.get(el) ?? nextKey++;
	keys.set(el, key);
	return key;
}
function collect(el: HTMLElement) {
	return Array.from(el.querySelectorAll<HTMLElement>(anchors)).flatMap((node) => {
		const text = Array.from(node.querySelectorAll("p:not([data-transcript-quoted] p)"))
			.map((p) => p.textContent)
			.join(" ")
			.replace(/\s+/g, " ")
			.trim();
		return text ? [{ node, text, key: keyOf(node) }] : [];
	});
}
export function Outlines() {
	const [roots, setRoots] = useState<HTMLElement[]>([]);
	useEffect(() => {
		let frame = 0;
		const find = () => {
			frame = 0;
			const list = Array.from(document.querySelectorAll<HTMLElement>(scroller));
			setRoots((old) => (old.length === list.length && old.every((v, i) => v === list[i]) ? old : list));
		};
		const contains = (node: Node) =>
			node instanceof Element && (node.matches(scroller) || node.querySelector(scroller) !== null);
		const observer = new MutationObserver((records) => {
			if (frame) return;
			for (const r of records) {
				if (r.target instanceof Element && r.target.closest("[data-transcript-scroller],[data-mochi-toc]"))
					continue;
				if (Array.from(r.addedNodes).some(contains) || Array.from(r.removedNodes).some(contains)) {
					frame = requestAnimationFrame(find);
					break;
				}
			}
		});
		find();
		observer.observe(document.body, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, []);
	return (
		<>
			{roots.map((root) =>
				root.parentElement ? createPortal(<Outline key={keyOf(root)} root={root} />, root.parentElement) : null,
			)}
		</>
	);
}
function Outline({ root }: { root: HTMLElement }) {
	const [entries, setEntries] = useState(() => collect(root));
	const [active, setActive] = useState(0);
	const [open, setOpen] = useState(false);
	const [overflow, setOverflow] = useState(false);
	const [limit, setLimit] = useState(20);
	const hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	useEffect(() => () => clearTimeout(hover.current), []);
	const trigger = useRef<HTMLButtonElement>(null);
	const box = useRef<HTMLElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const id = useId();
	const chinese = (document.documentElement.lang || navigator.language).toLowerCase().startsWith("zh");
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const relevant = (node: Node) =>
			node instanceof Element && (node.matches(anchors) || node.querySelector(anchors) !== null);
		const measure = () => {
			setOverflow(root.scrollHeight > root.clientHeight + 16);
			setLimit(Math.max(4, Math.min(root.clientWidth < 560 ? 10 : 28, Math.floor((root.clientHeight * 0.52) / 11))));
		};
		const size = new ResizeObserver(measure);
		let content = root.firstElementChild;
		size.observe(root);
		if (content) size.observe(content);
		const observer = new MutationObserver((records) => {
			if (content !== root.firstElementChild) {
				if (content) size.unobserve(content);
				content = root.firstElementChild;
				if (content) size.observe(content);
				measure();
			}
			if (timer !== undefined) return;
			for (const r of records) {
				const target = r.target instanceof Element ? r.target : r.target.parentElement;
				if (
					r.type === "attributes" ||
					target?.closest(anchors) ||
					Array.from(r.addedNodes).some(relevant) ||
					Array.from(r.removedNodes).some(relevant)
				) {
					timer = setTimeout(() => {
						timer = undefined;
						setEntries(collect(root));
					}, 150);
					break;
				}
			}
		});
		observer.observe(root, {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: ["data-transcript-user"],
		});
		return () => {
			observer.disconnect();
			size.disconnect();
			clearTimeout(timer);
		};
	}, [root]);
	useEffect(() => {
		if (entries.length < 2 || !overflow) return;
		let frame = 0;
		const locate = () => {
			frame = 0;
			const line = root.getBoundingClientRect().top + root.clientHeight * 0.24;
			let lo = 0,
				hi = entries.length;
			while (lo < hi) {
				const mid = (lo + hi) >>> 1;
				const item = entries[mid];
				if (item && item.node.getBoundingClientRect().top <= line) lo = mid + 1;
				else hi = mid;
			}
			const bottom = root.hasAttribute("data-reversed")
				? Math.abs(root.scrollTop) < 2
				: root.scrollHeight - root.clientHeight - root.scrollTop < 2;
			setActive(bottom ? entries.length - 1 : Math.max(0, lo - 1));
		};
		const update = () => {
			if (!frame) frame = requestAnimationFrame(locate);
		};
		update();
		root.addEventListener("scroll", update, { passive: true });
		const resize = new ResizeObserver(update);
		resize.observe(root);
		return () => {
			root.removeEventListener("scroll", update);
			resize.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [root, entries, overflow]);
	useEffect(() => {
		if (!open || !overflow || entries.length < 2) return;
		const outside = (e: Event) => {
			if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
		};
		const key = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				setOpen(false);
				trigger.current?.focus({ preventScroll: true });
			}
		};
		document.addEventListener("focusin", outside, true);
		document.addEventListener("pointerdown", outside, true);
		document.addEventListener("keydown", key, true);
		return () => {
			document.removeEventListener("focusin", outside, true);
			document.removeEventListener("pointerdown", outside, true);
			document.removeEventListener("keydown", key, true);
		};
	}, [open, overflow, entries.length]);
	useEffect(() => {
		if (!open || !list.current) return;
		const menu = list.current;
		const row = menu.children.item(active);
		if (row instanceof HTMLElement) menu.scrollTop = row.offsetTop - menu.clientHeight / 2 + row.offsetHeight / 2;
	}, [open, active]);
	if (!overflow || entries.length < 2) return null;
	const count = Math.min(limit, entries.length);
	const current = Math.min(entries.length - 1, active);
	const mark = Math.floor((current * count) / entries.length);
	const title = chinese ? "對話目錄" : "Conversation outline";
	return (
		<nav
			aria-label={title}
			data-mochi-toc=""
			className={css.rail}
			ref={box}
			onPointerLeave={(e) => {
				if (e.pointerType === "mouse" && !box.current?.contains(document.activeElement)) setOpen(false);
			}}
		>
			<button
				type="button"
				ref={trigger}
				className={css.trigger}
				aria-label={title}
				aria-expanded={open}
				aria-controls={id}
				onPointerEnter={(e) => {
					if (e.pointerType === "mouse" && window.matchMedia("(hover: hover)").matches) {
						clearTimeout(hover.current);
						hover.current = setTimeout(() => setOpen(true), 100);
					}
				}}
				onPointerLeave={() => clearTimeout(hover.current)}
				onClick={() => {
					clearTimeout(hover.current);
					setOpen(true);
				}}
			>
				{Array.from({ length: count }, (_, i) => (
					<span
						key={entries[Math.floor((i * entries.length) / count)]?.key}
						data-active={mark === i ? "" : undefined}
					/>
				))}
			</button>
			{open && (
				<div id={id} ref={list} className={css.menu}>
					{entries.map(({ node, text, key }, i) => (
						<button
							key={key}
							type="button"
							aria-current={i === current ? "location" : undefined}
							onClick={() => {
								setOpen(false);
								root.focus({ preventScroll: true });
								root.scrollBy({
									top: node.getBoundingClientRect().top - root.getBoundingClientRect().top - 32,
									behavior: "instant",
								});
							}}
						>
							{text}
						</button>
					))}
				</div>
			)}
		</nav>
	);
}
