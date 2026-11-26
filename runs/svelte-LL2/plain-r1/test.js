import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({
	effects: /** @type {Function[]} */ ([]),
	teardowns: /** @type {Function[]} */ ([])
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (fn) => {
		state.effects.push(fn);
		fn();
	},
	effect: (fn) => {
		state.effects.push(fn);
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

	beforeEach(() => {
		state.effects.length = 0;
		state.teardowns.length = 0;
		raf_callbacks = [];
		next_id = 1;
		vi.stubGlobal(
			'requestAnimationFrame',
			vi.fn((cb) => {
				raf_callbacks.push(cb);
				return next_id++;
			})
		);
		vi.stubGlobal('cancelAnimationFrame', vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('schedules a raf and registers a timeupdate listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
	});

	it('sets media.currentTime from get() in the render effect', () => {
		const media = make_media();
		bind_current_time(media, () => 5, vi.fn());
		expect(media.currentTime).toBe(5);
	});

	it('converts the value from get() to a number', () => {
		const media = make_media();
		bind_current_time(media, () => '7.5', vi.fn());
		expect(media.currentTime).toBe(7.5);
	});

	it('does not set currentTime when get() yields NaN', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());
		expect(media.currentTime).toBe(3);

		const media2 = make_media({ currentTime: 4 });
		bind_current_time(media2, () => 'abc', vi.fn());
		expect(media2.currentTime).toBe(4);
	});

	it('calls set with the media currentTime when the timeupdate callback fires', () => {
		const media = make_media({ currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 12;
		const cb = media.addEventListener.mock.calls[0][1];
		cb();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(12);
	});

	it('does not call set again if the time has not changed', () => {
		const media = make_media({ currentTime: 2 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		cb();
		cb();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(2);
	});

	it('does not call set if the value was just applied from get()', () => {
		const media = make_media({ currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, () => 5, set);

		const cb = media.addEventListener.mock.calls[0][1];
		cb(); // media.currentTime is now 5, equal to the tracked value
		expect(set).not.toHaveBeenCalled();
	});

	it('does not schedule another frame when media is paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => undefined, vi.fn());

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
	});

	it('cancels the previous frame and schedules another when media is playing', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => undefined, vi.fn());

		const cb = media.addEventListener.mock.calls[0][1];
		cb();

		expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
		expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
	});

	it('the raf callback itself reports time updates', () => {
		const media = make_media({ paused: true, currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 9;
		raf_callbacks[0]();
		expect(set).toHaveBeenCalledWith(9);
	});

	it('re-running the effect with a new value updates currentTime', () => {
		const media = make_media();
		let current = 1;
		bind_current_time(media, () => current, vi.fn());
		expect(media.currentTime).toBe(1);

		current = 20;
		state.effects[0]();
		expect(media.currentTime).toBe(20);
	});

	it('does not reassign currentTime when the value is unchanged', () => {
		let writes = 0;
		let time = 0;
		const media = make_media();
		Object.defineProperty(media, 'currentTime', {
			get: () => time,
			set: (v) => {
				writes++;
				time = v;
			}
		});

		bind_current_time(media, () => 4, vi.fn());
		expect(writes).toBe(1);
		state.effects[0]();
		expect(writes).toBe(1);
	});

	it('uses get as the setter when set is not provided', () => {
		const media = make_media({ currentTime: 8 });
		const fn = vi.fn();
		bind_current_time(media, fn);

		// effect called fn() with no args -> undefined -> NaN, so no assignment
		expect(media.currentTime).toBe(8);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(fn).toHaveBeenLastCalledWith(8);
	});

	it('teardown cancels the animation frame and removes the listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());
		const cb = media.addEventListener.mock.calls[0][1];

		expect(state.teardowns).toHaveLength(1);
		state.teardowns[0]();

		expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', cb);
	});
});
