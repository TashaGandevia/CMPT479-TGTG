import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const effects = vi.hoisted(() => ({
	render_effects: /** @type {Function[]} */ ([]),
	teardowns: /** @type {Function[]} */ ([])
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (/** @type {Function} */ fn) => {
		effects.render_effects.push(fn);
	},
	effect: (/** @type {Function} */ fn) => {
		effects.render_effects.push(fn);
	},
	teardown: (/** @type {Function} */ fn) => {
		effects.teardowns.push(fn);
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
		effects.render_effects.length = 0;
		effects.teardowns.length = 0;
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

	it('requests an animation frame and listens to timeupdate on setup', () => {
		const media = make_media();
		bind_current_time(media, vi.fn(() => 0), vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(effects.render_effects.length).toBe(1);
		expect(effects.teardowns.length).toBe(1);
	});

	it('calls set with the media currentTime when it changes (timeupdate)', () => {
		const media = make_media({ currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, vi.fn(() => 0), set);

		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 4.5;
		handler();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(4.5);

		// unchanged value does not call set again
		handler();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 5;
		handler();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(5);
	});

	it('does not schedule another frame while paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, vi.fn(() => 0), vi.fn());
		const handler = media.addEventListener.mock.calls[0][1];

		raf.mockClear();
		handler();

		expect(raf).not.toHaveBeenCalled();
		expect(caf).toHaveBeenCalledWith(1);
	});

	it('keeps looping with requestAnimationFrame while playing', () => {
		const media = make_media({ paused: false });
		const set = vi.fn();
		bind_current_time(media, vi.fn(() => 0), set);

		expect(raf).toHaveBeenCalledTimes(1);
		const first = raf_callbacks.get(1);

		media.currentTime = 1;
		first();

		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenCalledWith(1);

		media.currentTime = 2;
		raf_callbacks.get(2)();
		expect(raf).toHaveBeenCalledTimes(3);
		expect(set).toHaveBeenLastCalledWith(2);

		// stops when paused
		media.paused = true;
		media.currentTime = 3;
		raf_callbacks.get(3)();
		expect(raf).toHaveBeenCalledTimes(3);
		expect(set).toHaveBeenLastCalledWith(3);
	});

	it('writes the value from get() to media.currentTime in the render effect', () => {
		const media = make_media();
		let current = 10;
		const get = vi.fn(() => current);
		bind_current_time(media, get, vi.fn());

		const run = effects.render_effects[0];
		run();
		expect(media.currentTime).toBe(10);

		current = 20;
		run();
		expect(media.currentTime).toBe(20);
	});

	it('converts the value from get() to a number', () => {
		const media = make_media();
		bind_current_time(media, vi.fn(() => '7.5'), vi.fn());

		effects.render_effects[0]();
		expect(media.currentTime).toBe(7.5);
	});

	it('does not assign NaN to currentTime', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, vi.fn(() => undefined), vi.fn());

		effects.render_effects[0]();
		expect(media.currentTime).toBe(3);
	});

	it('does not reassign currentTime when the value equals the last reported one', () => {
		let assigned = [];
		let time = 0;
		const media = make_media();
		Object.defineProperty(media, 'currentTime', {
			get: () => time,
			set: (v) => {
				assigned.push(v);
				time = v;
			}
		});
		let bound = 0;
		const set = vi.fn((v) => {
			bound = v;
		});
		bind_current_time(media, () => bound, set);

		const handler = media.addEventListener.mock.calls[0][1];
		time = 6;
		handler();
		expect(set).toHaveBeenCalledWith(6);

		effects.render_effects[0]();
		expect(assigned).toEqual([]);
	});

	it('uses get as set when set is omitted', () => {
		const media = make_media({ currentTime: 0 });
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 3;
		handler();

		expect(get).toHaveBeenCalledWith(3);
	});

	it('cancels the frame and removes the listener on teardown', () => {
		const media = make_media();
		bind_current_time(media, vi.fn(() => 0), vi.fn());
		const handler = media.addEventListener.mock.calls[0][1];

		caf.mockClear();
		effects.teardowns[0]();

		expect(caf).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', handler);
	});
});
