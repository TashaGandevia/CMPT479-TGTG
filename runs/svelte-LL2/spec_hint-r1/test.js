import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({
	render: [],
	teardown: []
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (fn) => {
		state.render.push(fn);
	},
	effect: (fn) => {
		state.render.push(fn);
	},
	teardown: (fn) => {
		state.teardown.push(fn);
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
		removeEventListener: vi.fn((name, fn) => {
			if (listeners[name] === fn) delete listeners[name];
		}),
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
		state.render.length = 0;
		state.teardown.length = 0;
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

	it('schedules an animation frame and listens to timeupdate on setup', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(state.render.length).toBe(1);
		expect(state.teardown.length).toBe(1);
	});

	it('sets media.currentTime from the getter in the render effect', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 12.5, set);

		state.render[0]();
		expect(media.currentTime).toBe(12.5);
		expect(set).not.toHaveBeenCalled();
	});

	it('converts getter value to a number', () => {
		const media = make_media();
		bind_current_time(media, () => '7', vi.fn());

		state.render[0]();
		expect(media.currentTime).toBe(7);
	});

	it('does not set currentTime when the getter value is NaN', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());

		state.render[0]();
		expect(media.currentTime).toBe(3);

		const media2 = make_media({ currentTime: 4 });
		bind_current_time(media2, () => 'abc', vi.fn());
		state.render[1]();
		expect(media2.currentTime).toBe(4);
	});

	it('calls set with the media time on timeupdate when it changed', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		media.currentTime = 5;
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(5);

		// unchanged value -> no further call
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 6;
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(6);
	});

	it('does not call set when the value was just written by the render effect', () => {
		const media = make_media({ currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, () => 9, set);

		state.render[0]();
		expect(media.currentTime).toBe(9);

		media.listeners.timeupdate();
		expect(set).not.toHaveBeenCalled();
	});

	it('does not reschedule the raf loop while paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => 0, vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		media.currentTime = 1;
		media.listeners.timeupdate();
		expect(raf).toHaveBeenCalledTimes(1);
		expect(caf).toHaveBeenCalled();
	});

	it('keeps scheduling animation frames while playing', () => {
		const media = make_media({ paused: false });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);
		expect(raf).toHaveBeenCalledTimes(1);

		media.currentTime = 1;
		const [[first_id, first_cb]] = [...raf_callbacks.entries()];
		first_cb();
		expect(caf).toHaveBeenCalledWith(first_id);
		expect(raf).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenCalledWith(1);

		media.currentTime = 2;
		[...raf_callbacks.values()][0]();
		expect(raf).toHaveBeenCalledTimes(3);
		expect(set).toHaveBeenLastCalledWith(2);
	});

	it('stops the raf loop once the media is paused', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());

		[...raf_callbacks.values()][0]();
		expect(raf).toHaveBeenCalledTimes(2);

		media.paused = true;
		[...raf_callbacks.values()][0]();
		expect(raf).toHaveBeenCalledTimes(2);
	});

	it('uses the getter as setter when set is omitted', () => {
		const media = make_media();
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		media.currentTime = 8;
		media.listeners.timeupdate();
		expect(get).toHaveBeenCalledWith(8);
	});

	it('cleans up on teardown', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());
		const handler = media.listeners.timeupdate;
		const id = raf.mock.results[0].value;

		caf.mockClear();
		state.teardown[0]();

		expect(caf).toHaveBeenCalledWith(id);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', handler);
		expect(media.listeners.timeupdate).toBeUndefined();
	});
});
