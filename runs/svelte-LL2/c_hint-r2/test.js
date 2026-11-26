import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({
	render_effects: [],
	teardowns: []
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (fn) => {
		state.render_effects.push(fn);
	},
	effect: (fn) => {
		state.render_effects.push(fn);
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
	const listeners = {};
	return {
		paused: true,
		currentTime: 0,
		addEventListener: vi.fn((name, fn) => {
			listeners[name] = fn;
		}),
		removeEventListener: vi.fn(),
		listeners,
		...overrides
	};
}

describe('bind_current_time', () => {
	let raf_callbacks;
	let next_id;
	let raf;
	let caf;

	beforeEach(() => {
		state.render_effects.length = 0;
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
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(state.render_effects).toHaveLength(1);
		expect(state.teardowns).toHaveLength(1);
	});

	it('sets media.currentTime from get() in the render effect', () => {
		const media = make_media();
		bind_current_time(
			media,
			() => 5,
			vi.fn()
		);
		state.render_effects[0]();
		expect(media.currentTime).toBe(5);
	});

	it('converts value to number', () => {
		const media = make_media();
		bind_current_time(media, () => '12.5', vi.fn());
		state.render_effects[0]();
		expect(media.currentTime).toBe(12.5);
	});

	it('does not set currentTime when value is NaN', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());
		state.render_effects[0]();
		expect(media.currentTime).toBe(3);
	});

	it('treats null as 0', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => null, vi.fn());
		state.render_effects[0]();
		expect(media.currentTime).toBe(0);
	});

	it('timeupdate callback calls set with the media currentTime when paused, without scheduling raf', () => {
		const media = make_media({ paused: true, currentTime: 7 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		raf.mockClear();
		caf.mockClear();
		media.listeners.timeupdate();

		expect(caf).toHaveBeenCalledTimes(1);
		expect(raf).not.toHaveBeenCalled();
		expect(set).toHaveBeenCalledWith(7);
	});

	it('schedules another raf when media is playing', () => {
		const media = make_media({ paused: false, currentTime: 1 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		raf.mockClear();
		media.listeners.timeupdate();

		expect(raf).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(1);
	});

	it('the initial raf callback invokes set', () => {
		const media = make_media({ currentTime: 2 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		const [cb] = [...raf_callbacks.values()];
		cb();
		expect(set).toHaveBeenCalledWith(2);
	});

	it('does not call set again if the time did not change', () => {
		const media = make_media({ currentTime: 4 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.listeners.timeupdate();
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 5;
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(5);
	});

	it('does not call set when the value came from get() and media matches', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 5, set);

		state.render_effects[0]();
		expect(media.currentTime).toBe(5);

		media.listeners.timeupdate();
		expect(set).not.toHaveBeenCalled();
	});

	it('does not reassign currentTime if get() value is unchanged', () => {
		let current = 5;
		const writes = [];
		const media = make_media();
		let time = 0;
		Object.defineProperty(media, 'currentTime', {
			get: () => time,
			set: (v) => {
				writes.push(v);
				time = v;
			}
		});
		bind_current_time(media, () => current, vi.fn());

		state.render_effects[0]();
		state.render_effects[0]();
		expect(writes).toEqual([5]);

		current = 8;
		state.render_effects[0]();
		expect(writes).toEqual([5, 8]);
	});

	it('uses get as set when set is omitted', () => {
		const media = make_media({ currentTime: 9 });
		const get = vi.fn(() => undefined);
		bind_current_time(media, get);

		get.mockClear();
		media.listeners.timeupdate();
		expect(get).toHaveBeenCalledWith(9);
	});

	it('teardown cancels the raf and removes the listener', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());

		const handler = media.listeners.timeupdate;
		caf.mockClear();
		state.teardowns[0]();

		expect(caf).toHaveBeenCalledTimes(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', handler);
	});
});
