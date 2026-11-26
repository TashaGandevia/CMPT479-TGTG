import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: vi.fn(),
	effect: vi.fn(),
	teardown: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/dom/elements/bindings/shared.js', () => ({
	listen: vi.fn()
}));

import { bind_current_time } from '../packages/svelte/src/internal/client/dom/elements/bindings/media.js';
import {
	render_effect,
	teardown
} from '../packages/svelte/src/internal/client/reactivity/effects.js';

describe('bind_current_time', () => {
	let raf_callbacks;
	let next_id;
	let media;
	let listeners;
	let effect_fn;
	let teardown_fn;

	beforeEach(() => {
		raf_callbacks = new Map();
		next_id = 1;
		listeners = {};
		effect_fn = undefined;
		teardown_fn = undefined;

		vi.stubGlobal(
			'requestAnimationFrame',
			vi.fn((cb) => {
				const id = next_id++;
				raf_callbacks.set(id, cb);
				return id;
			})
		);
		vi.stubGlobal(
			'cancelAnimationFrame',
			vi.fn((id) => {
				raf_callbacks.delete(id);
			})
		);

		render_effect.mockReset();
		teardown.mockReset();
		render_effect.mockImplementation((fn) => {
			effect_fn = fn;
			fn();
		});
		teardown.mockImplementation((fn) => {
			teardown_fn = fn;
		});

		media = {
			paused: true,
			currentTime: 0,
			addEventListener: vi.fn((name, cb) => {
				listeners[name] = cb;
			}),
			removeEventListener: vi.fn((name, cb) => {
				if (listeners[name] === cb) delete listeners[name];
			})
		};
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	function run_raf() {
		const entries = [...raf_callbacks.entries()];
		raf_callbacks.clear();
		for (const [, cb] of entries) cb();
	}

	it('schedules an animation frame and listens to timeupdate', () => {
		bind_current_time(media, () => 0, vi.fn());

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('sets media.currentTime from get() in the render effect', () => {
		bind_current_time(media, () => 12.5, vi.fn());
		expect(media.currentTime).toBe(12.5);
	});

	it('coerces the value from get() to a number', () => {
		bind_current_time(media, () => '7', vi.fn());
		expect(media.currentTime).toBe(7);
	});

	it('does not set currentTime when get() yields NaN / undefined', () => {
		media.currentTime = 3;
		bind_current_time(media, () => undefined, vi.fn());
		expect(media.currentTime).toBe(3);
	});

	it('calls set with media.currentTime on animation frame when it changed', () => {
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 4;
		run_raf();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(4);
	});

	it('does not call set again when currentTime is unchanged', () => {
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 4;
		listeners.timeupdate();
		listeners.timeupdate();

		expect(set).toHaveBeenCalledTimes(1);
	});

	it('does not call set when the value equals the one applied from get()', () => {
		const set = vi.fn();
		bind_current_time(media, () => 5, set);

		expect(media.currentTime).toBe(5);
		run_raf();
		expect(set).not.toHaveBeenCalled();
	});

	it('keeps requesting frames while playing', () => {
		bind_current_time(media, () => undefined, vi.fn());
		media.paused = false;

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		run_raf();
		expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
		run_raf();
		expect(requestAnimationFrame).toHaveBeenCalledTimes(3);
	});

	it('does not request another frame while paused', () => {
		bind_current_time(media, () => undefined, vi.fn());
		media.paused = true;

		run_raf();
		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(raf_callbacks.size).toBe(0);
	});

	it('timeupdate event triggers the update and cancels pending frame', () => {
		const set = vi.fn();
		bind_current_time(media, () => undefined, set);

		media.currentTime = 9;
		listeners.timeupdate();

		expect(cancelAnimationFrame).toHaveBeenCalled();
		expect(set).toHaveBeenCalledWith(9);
	});

	it('timeupdate while playing schedules a new frame without duplicating', () => {
		bind_current_time(media, () => undefined, vi.fn());
		media.paused = false;

		listeners.timeupdate();
		// the initial frame was cancelled, a new one scheduled
		expect(raf_callbacks.size).toBe(1);
	});

	it('re-running the effect with a new value updates currentTime', () => {
		let current = 1;
		bind_current_time(media, () => current, vi.fn());
		expect(media.currentTime).toBe(1);

		current = 20;
		effect_fn();
		expect(media.currentTime).toBe(20);
	});

	it('re-running the effect with the value last reported by media does not reassign currentTime', () => {
		let current = undefined;
		const set = vi.fn((v) => {
			current = v;
		});
		bind_current_time(media, () => current, set);

		media.currentTime = 3;
		listeners.timeupdate();
		expect(set).toHaveBeenCalledWith(3);

		// change currentTime directly to a sentinel to detect reassignment
		media.currentTime = 3.5;
		effect_fn(); // get() returns 3 === value
		expect(media.currentTime).toBe(3.5);
	});

	it('uses get as set when set is omitted', () => {
		const get = vi.fn(() => undefined);
		bind_current_time(media, get);

		get.mockClear();
		media.currentTime = 6;
		listeners.timeupdate();

		expect(get).toHaveBeenCalledWith(6);
	});

	it('teardown cancels the animation frame and removes the listener', () => {
		bind_current_time(media, () => 0, vi.fn());
		const handler = listeners.timeupdate;

		expect(teardown_fn).toBeTypeOf('function');
		teardown_fn();

		expect(cancelAnimationFrame).toHaveBeenCalled();
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', handler);
		expect(listeners.timeupdate).toBeUndefined();
		expect(raf_callbacks.size).toBe(0);
	});
});
