import { describe, it, expect, vi, beforeEach } from 'vitest';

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

	beforeEach(() => {
		vi.clearAllMocks();
		raf_callbacks = new Map();
		next_id = 1;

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

		media = {
			paused: true,
			currentTime: 0,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn()
		};
	});

	function get_timeupdate_callback() {
		const call = media.addEventListener.mock.calls.find((c) => c[0] === 'timeupdate');
		return call[1];
	}

	function run_render_effect() {
		const fn = render_effect.mock.calls[0][0];
		fn();
	}

	it('requests an animation frame and listens to timeupdate on setup', () => {
		bind_current_time(media, vi.fn(() => 0), vi.fn());

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('calls set with the media currentTime when the callback runs and the value changed', () => {
		const set = vi.fn();
		bind_current_time(media, vi.fn(() => 0), set);

		media.currentTime = 5;
		get_timeupdate_callback()();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(5);
	});

	it('does not call set again if currentTime did not change', () => {
		const set = vi.fn();
		bind_current_time(media, vi.fn(() => 0), set);

		media.currentTime = 5;
		const cb = get_timeupdate_callback();
		cb();
		cb();

		expect(set).toHaveBeenCalledTimes(1);
	});

	it('calls set again when currentTime changes to a new value', () => {
		const set = vi.fn();
		bind_current_time(media, vi.fn(() => 0), set);
		const cb = get_timeupdate_callback();

		media.currentTime = 1;
		cb();
		media.currentTime = 2;
		cb();

		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenNthCalledWith(1, 1);
		expect(set).toHaveBeenNthCalledWith(2, 2);
	});

	it('does not schedule another animation frame when media is paused', () => {
		bind_current_time(media, vi.fn(() => 0), vi.fn());
		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

		media.paused = true;
		get_timeupdate_callback()();

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(cancelAnimationFrame).toHaveBeenCalledTimes(1);
	});

	it('schedules another animation frame when media is playing, cancelling the previous one', () => {
		bind_current_time(media, vi.fn(() => 0), vi.fn());
		const first_id = 1;

		media.paused = false;
		get_timeupdate_callback()();

		expect(cancelAnimationFrame).toHaveBeenCalledWith(first_id);
		expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
	});

	it('runs the raf callback loop while playing and stops once paused', () => {
		const set = vi.fn();
		bind_current_time(media, vi.fn(() => 0), set);

		media.paused = false;
		media.currentTime = 1;
		// run the pending raf callback
		const [[id, cb]] = [...raf_callbacks.entries()];
		cb();
		expect(set).toHaveBeenCalledWith(1);
		expect(requestAnimationFrame).toHaveBeenCalledTimes(2);

		media.currentTime = 2;
		const [[, cb2]] = [...raf_callbacks.entries()];
		cb2();
		expect(set).toHaveBeenCalledWith(2);
		expect(requestAnimationFrame).toHaveBeenCalledTimes(3);

		media.paused = true;
		media.currentTime = 3;
		const [[, cb3]] = [...raf_callbacks.entries()];
		cb3();
		expect(set).toHaveBeenCalledWith(3);
		expect(requestAnimationFrame).toHaveBeenCalledTimes(3);
		expect(id).toBe(1);
	});

	it('sets media.currentTime from get() in the render effect', () => {
		const get = vi.fn(() => 12);
		bind_current_time(media, get, vi.fn());

		run_render_effect();

		expect(media.currentTime).toBe(12);
	});

	it('converts the value returned by get() to a number', () => {
		const get = vi.fn(() => '7.5');
		bind_current_time(media, get, vi.fn());

		run_render_effect();

		expect(media.currentTime).toBe(7.5);
	});

	it('does not set media.currentTime when get() returns NaN-producing values', () => {
		const get = vi.fn(() => undefined);
		bind_current_time(media, get, vi.fn());
		media.currentTime = 3;

		run_render_effect();

		expect(media.currentTime).toBe(3);
	});

	it('does not reassign currentTime if the value equals the last known value', () => {
		const set = vi.fn();
		let current = 0;
		const get = vi.fn(() => current);
		let assignments = 0;
		let time = 0;
		Object.defineProperty(media, 'currentTime', {
			get: () => time,
			set: (v) => {
				assignments++;
				time = v;
			}
		});

		bind_current_time(media, get, set);

		current = 4;
		run_render_effect();
		expect(assignments).toBe(1);
		expect(time).toBe(4);

		// same value again: no reassignment
		run_render_effect();
		expect(assignments).toBe(1);
	});

	it('does not write back to media when the value came from the media itself', () => {
		const set = vi.fn();
		let current = 0;
		const get = vi.fn(() => current);
		let assignments = 0;
		let time = 0;
		Object.defineProperty(media, 'currentTime', {
			get: () => time,
			set: (v) => {
				assignments++;
				time = v;
			}
		});

		bind_current_time(media, get, set);

		time = 9;
		get_timeupdate_callback()();
		expect(set).toHaveBeenCalledWith(9);

		current = 9;
		run_render_effect();
		expect(assignments).toBe(0);
	});

	it('uses get as set when set is not provided', () => {
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		media.currentTime = 6;
		get_timeupdate_callback()();

		expect(get).toHaveBeenCalledWith(6);
	});

	it('cleans up on teardown', () => {
		bind_current_time(media, vi.fn(() => 0), vi.fn());
		const cb = get_timeupdate_callback();

		const teardown_fn = teardown.mock.calls[0][0];
		cancelAnimationFrame.mockClear();
		teardown_fn();

		expect(cancelAnimationFrame).toHaveBeenCalledTimes(1);
		expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', cb);
	});

	it('teardown cancels the latest raf id', () => {
		bind_current_time(media, vi.fn(() => 0), vi.fn());

		media.paused = false;
		get_timeupdate_callback()(); // schedules raf id 2

		cancelAnimationFrame.mockClear();
		teardown.mock.calls[0][0]();

		expect(cancelAnimationFrame).toHaveBeenCalledWith(2);
	});
});
