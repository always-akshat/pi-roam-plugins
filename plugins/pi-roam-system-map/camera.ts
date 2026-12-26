export const identity = { x: 0, y: 0, k: 1 };
export type Camera = typeof identity;
type Point = { x: number; y: number };
export function magnify(camera: Camera, factor: number, anchor: Point = identity): Camera {
	if (!Number.isFinite(factor) || factor <= 0) return camera;
	const k = Math.min(12, Math.max(0.25, camera.k * factor));
	if (k === camera.k) return camera;
	const difference = 1 / camera.k - 1 / k;
	return { x: camera.x + anchor.x * difference, y: camera.y + anchor.y * difference, k };
}
export function wheelFactor(delta: number, pinch: boolean) {
	return Math.exp(-delta * (pinch ? 0.01 : 0.0015));
}

type Update = (operation: (camera: Camera) => Camera) => void;
export function attachTrackpad(svg: SVGSVGElement, width: number, height: number, update: Update) {
	let gesture: { scale: number; anchor: Point } | undefined;
	const bounds = () => {
		const r = svg.getBoundingClientRect();
		const fit = Math.min(r.width / width, r.height / height);
		return { r, fit };
	};
	const anchorAt = (x: number, y: number) => {
		const { r, fit } = bounds();
		if (!fit) return identity;
		return { x: (x - r.left - r.width / 2) / fit, y: (y - r.top - r.height / 2) / fit };
	};
	const mac = /Mac/.test(navigator.platform);
	const wheel = (e: WheelEvent) => {
		if (e.defaultPrevented) return;
		e.preventDefault();
		if (gesture) return;
		const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? svg.clientHeight : 1;
		const pinch = e.ctrlKey || e.metaKey;
		if (!pinch && e.deltaMode === 0 && (mac || e.deltaX !== 0)) {
			const { fit } = bounds();
			if (!fit) return;
			const dx = e.deltaX / fit,
				dy = e.deltaY / fit;
			update((c) => ({ ...c, x: c.x + dx / c.k, y: c.y + dy / c.k }));
			return;
		}
		const anchor = anchorAt(e.clientX, e.clientY);
		const factor = wheelFactor(e.deltaY * unit, pinch);
		update((c) => magnify(c, factor, anchor));
	};
	const start = (e: Event) => {
		e.preventDefault();
		const anchor =
			"clientX" in e && typeof e.clientX === "number" && "clientY" in e && typeof e.clientY === "number"
				? anchorAt(e.clientX, e.clientY)
				: identity;
		gesture = { anchor, scale: 1 };
	};
	const change = (e: Event) => {
		if (!gesture || !("scale" in e) || typeof e.scale !== "number" || !Number.isFinite(e.scale) || e.scale <= 0)
			return;
		e.preventDefault();
		const { anchor, scale } = gesture;
		const ratio = e.scale / scale;
		gesture.scale = e.scale;
		update((c) => magnify(c, ratio, anchor));
	};
	const end = () => {
		gesture = undefined;
	};
	const options = { passive: false };
	svg.addEventListener("wheel", wheel, options);
	svg.addEventListener("gesturestart", start, options);
	svg.addEventListener("gesturechange", change, options);
	svg.addEventListener("gestureend", end);
	window.addEventListener("blur", end);
	return () => {
		svg.removeEventListener("wheel", wheel);
		svg.removeEventListener("gesturestart", start);
		svg.removeEventListener("gesturechange", change);
		svg.removeEventListener("gestureend", end);
		window.removeEventListener("blur", end);
	};
}
