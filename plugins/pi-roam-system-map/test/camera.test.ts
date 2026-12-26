import { it } from "node:test";
import assert from "node:assert/strict";
import { identity, magnify, wheelFactor } from "../camera.ts";
it("keeps the point under the cursor stationary, even at the zoom limits", () => {
	for (const k of [0.25, 0.8, 1, 2, 12])
		for (const factor of [0.01, 0.94, 1.1, 30]) {
			const anchor = { x: -210, y: 133 };
			const before = { x: 53, y: -90, k };
			const after = magnify(before, factor, anchor);
			assert.ok(after.k >= 0.25 && after.k <= 12);
			for (const axis of ["x", "y"] as const)
				assert.ok(Math.abs(before[axis] + anchor[axis] / k - after[axis] - anchor[axis] / after.k) < 1e-9);
		}
});
it("scales with gesture distance instead of event count", () => {
	const fine = wheelFactor(-0.1, true);
	assert.ok(fine > 1 && fine < 1.002);
	assert.equal(wheelFactor(0, true), 1);
	assert.ok(Math.abs(fine ** 100 - wheelFactor(-10, true)) < 1e-10);
	assert.equal(magnify(identity, Number.NaN), identity);
});
