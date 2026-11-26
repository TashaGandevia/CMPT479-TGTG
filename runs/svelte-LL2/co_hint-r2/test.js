import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: vi.fn(),
	effect: vi.fn(),
	teardown: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/dom/elements/bindings/shared.js', () => ({
	listen: vi.fn()
}));

import { render_effect, teardown } from '../packages/svelte/src/internal/client/reactivity/effects.js';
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
		render_effect.mockClear();
		teardown.mockClear();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	function timeupdate_handler(media) {
		const call = media.addEventListener.mock.calls.find((c) => c[0] === 'timeupdate');
		return call && call[1];
	}

	it('schedules a raf and registers a timeupdate listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledTimes(1);
		expect(media.addEventListener.mock.calls[0][0]).toBe('timeupdate');
		expect(typeof media.addEventListener.mock.calls[0][1]).toBe('function');
		// the raf callback is the same as the timeupdate listener
		expect(raf.mock.calls[0][0]).toBe(timeupdate_handler(media));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('render effect sets media.currentTime from get()', () => {
		const media = make_media();
		bind_current_time(media, () => 5, vi.fn());

		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(5);
	});

	it('coerces get() value to number', () => {
		const media = make_media();
		bind_current_time(media, () => '3.5', vi.fn());

		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(3.5);
	});

	it('does not set currentTime when value is NaN', () => {
		const media = make_media({ currentTime: 7 });
		bind_current_time(media, () => undefined, vi.fn());

		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(7);
	});

	it('does not set currentTime again if value did not change', () => {
		let current = 4;
		const writes = [];
		const media = {
			paused: true,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			set currentTime(v) {
				writes.push(v);
			},
			get currentTime() {
				return 0;
			}
		};
		bind_current_time(media, () => current, vi.fn());

		const effect_fn = render_effect.mock.calls[0][0];
		effect_fn();
		effect_fn();
		expect(writes).toEqual([4]);
		current = 6;
		effect_fn();
		expect(writes).toEqual([4, 6]);
	});

	it('callback calls set with media.currentTime when it changed', () => {
		const media = make_media({ paused: true, currentTime: 10 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		timeupdate_handler(media)();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(10);
	});

	it('callback does not call set again if time is unchanged', () => {
		const media = make_media({ paused: true, currentTime: 10 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const cb = timeupdate_handler(media);
		cb();
		cb();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 11;
		cb();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(11);
	});

	it('does not call set when currentTime equals value just written by the effect', () => {
		const media = make_media({ paused: true, currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, () => 8, set);

		render_effect.mock.calls[0][0]();
		media.currentTime = 8;
		timeupdate_handler(media)();
		expect(set).not.toHaveBeenCalled();
	});

	it('cancels previous raf and does not reschedule when paused', () => {
		const media = make_media({ paused: true, currentTime: 1 });
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		timeupdate_handler(media)();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(1);
	});

	it('reschedules raf when not paused', () => {
		const media = make_media({ paused: false, currentTime: 1 });
		bind_current_time(media, () => 0, vi.fn());

		timeupdate_handler(media)();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);

		// run the new raf callback, it should cancel id 2 and schedule id 3
		timeupdate_handler(media)();
		expect(caf).toHaveBeenLastCalledWith(2);
		expect(raf).toHaveBeenCalledTimes(3);
	});

	it('set defaults to get', () => {
		const media = make_media({ paused: true, currentTime: 12 });
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		timeupdate_handler(media)();
		expect(get).toHaveBeenCalledWith(12);
	});

	it('teardown cancels the latest raf and removes the listener', () => {
		const media = make_media({ paused: false, currentTime: 1 });
		bind_current_time(media, () => 0, vi.fn());

		const cb = timeupdate_handler(media);
		cb(); // raf id now 2
		caf.mockClear();

		teardown.mock.calls[0][0]();
		expect(caf).toHaveBeenCalledWith(2);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', cb);
	});
});
