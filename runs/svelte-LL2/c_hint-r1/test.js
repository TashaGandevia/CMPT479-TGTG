import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({
	renders: [],
	teardowns: []
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (fn) => {
		state.renders.push(fn);
		fn();
	},
	effect: (fn) => {
		fn();
	},
	teardown: (fn) => {
		state.teardowns.push(fn);
	}
}));

vi.mock('../packages/svelte/src/internal/client/dom/elements/bindings/shared.js', () => ({
	listen: vi.fn()
}));

import { bind_current_time } from '../packages/svelte/src/internal/client/dom/elements/bindings/media.js';

function make_media(overrides = {}) {
	return {
		paused: true,
		currentTime: 0,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		...overrides
	};
}

describe('bind_current_time', () => {
	let raf_callbacks;
	let next_id;
	let raf;
	let caf;

	beforeEach(() => {
		state.renders.length = 0;
		state.teardowns.length = 0;
		raf_callbacks = new Map();
		next_id = 1;
		raf = vi.fn((cb) => {
			const id = next_id++;
			raf_callbacks.set(id, cb);
			return id;
		});
		caf = vi.fn((id) => {
			raf_callbacks.delete(id);
		});
		vi.stubGlobal('requestAnimationFrame', raf);
		vi.stubGlobal('cancelAnimationFrame', caf);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('schedules a raf and registers a timeupdate listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledTimes(1);
		expect(media.addEventListener.mock.calls[0][0]).toBe('timeupdate');
		expect(typeof media.addEventListener.mock.calls[0][1]).toBe('function');
	});

	it('sets media.currentTime from get() in the render effect', () => {
		const media = make_media();
		bind_current_time(media, () => 5, vi.fn());
		expect(media.currentTime).toBe(5);
	});

	it('coerces the value from get() to a number', () => {
		const media = make_media();
		bind_current_time(media, () => '7.5', vi.fn());
		expect(media.currentTime).toBe(7.5);
	});

	it('does not set currentTime when get() returns NaN-ish values', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());
		expect(media.currentTime).toBe(3);

		const media2 = make_media({ currentTime: 4 });
		bind_current_time(media2, () => 'abc', vi.fn());
		expect(media2.currentTime).toBe(4);
	});

	it('does not reassign currentTime if value is unchanged on re-run', () => {
		let current = 0;
		const setter = vi.fn();
		const writes = [];
		const media = make_media();
		Object.defineProperty(media, 'currentTime', {
			get: () => current,
			set: (v) => {
				writes.push(v);
				current = v;
			}
		});
		bind_current_time(media, () => 2, setter);
		expect(writes).toEqual([2]);
		state.renders[0]();
		expect(writes).toEqual([2]);
	});

	it('calls set with media.currentTime when the raf callback runs and the value changed', () => {
		const media = make_media({ paused: true });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 10;
		const cb = [...raf_callbacks.values()][0];
		cb();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(10);
	});

	it('does not call set again if currentTime did not change', () => {
		const media = make_media({ paused: true });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 10;
		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		cb();
		expect(set).toHaveBeenCalledTimes(1);
	});

	it('does not call set when currentTime equals the value just written by the effect', () => {
		const media = make_media({ paused: true });
		const set = vi.fn();
		bind_current_time(media, () => 5, set);
		// effect wrote 5 to media.currentTime
		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(set).not.toHaveBeenCalled();
	});

	it('cancels the previous frame and schedules a new one while playing', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => undefined, vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);
	});

	it('does not schedule a new frame when paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => undefined, vi.fn());
		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(caf).toHaveBeenCalledTimes(1);
		expect(raf).toHaveBeenCalledTimes(1);
	});

	it('uses the same callback for raf and timeupdate', () => {
		const media = make_media();
		bind_current_time(media, () => undefined, vi.fn());
		const raf_cb = raf.mock.calls[0][0];
		const listener = media.addEventListener.mock.calls[0][1];
		expect(raf_cb).toBe(listener);
	});

	it('uses get as set when set is omitted', () => {
		const media = make_media({ paused: true });
		const get = vi.fn(() => undefined);
		bind_current_time(media, get);

		media.currentTime = 12;
		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(get).toHaveBeenCalledWith(12);
	});

	it('cleans up on teardown', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => undefined, vi.fn());
		expect(state.teardowns).toHaveLength(1);

		const listener = media.addEventListener.mock.calls[0][1];
		state.teardowns[0]();

		expect(caf).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', listener);
	});

	it('teardown cancels the latest raf id', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => undefined, vi.fn());
		const cb = media.addEventListener.mock.calls[0][1];
		cb(); // schedules id 2
		caf.mockClear();
		state.teardowns[0]();
		expect(caf).toHaveBeenCalledWith(2);
	});
});
