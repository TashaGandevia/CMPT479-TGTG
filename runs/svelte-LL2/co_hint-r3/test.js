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

	function timeupdate_cb(media) {
		const call = media.addEventListener.mock.calls.find((c) => c[0] === 'timeupdate');
		return call && call[1];
	}

	it('requests an animation frame and registers a timeupdate listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('uses the same callback for raf and timeupdate', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());
		expect(raf.mock.calls[0][0]).toBe(timeupdate_cb(media));
	});

	it('calls set with currentTime when it changes (paused: no new raf)', () => {
		const media = make_media({ paused: true, currentTime: 12 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);
		raf.mockClear();

		timeupdate_cb(media)();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(12);
		expect(raf).not.toHaveBeenCalled();
		expect(caf).toHaveBeenCalled();
	});

	it('schedules another frame while not paused and cancels the previous one', () => {
		const media = make_media({ paused: false, currentTime: 1 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);
		// first raf id is 1
		expect(raf).toHaveBeenCalledTimes(1);

		timeupdate_cb(media)();

		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenCalledWith(1);
	});

	it('does not call set again when currentTime is unchanged', () => {
		const media = make_media({ paused: true, currentTime: 5 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);
		const cb = timeupdate_cb(media);

		cb();
		cb();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 6;
		cb();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(6);
	});

	it('render effect writes the value from get to media.currentTime', () => {
		const media = make_media();
		let v = 10;
		bind_current_time(media, () => v, vi.fn());
		const effect_fn = render_effect.mock.calls[0][0];

		effect_fn();
		expect(media.currentTime).toBe(10);

		v = 20;
		effect_fn();
		expect(media.currentTime).toBe(20);
	});

	it('coerces the value from get to a number', () => {
		const media = make_media();
		bind_current_time(media, () => '3.5', vi.fn());
		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(3.5);
	});

	it('does not assign currentTime when get returns NaN-ish', () => {
		const media = make_media({ currentTime: 7 });
		bind_current_time(media, () => undefined, vi.fn());
		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(7);
	});

	it('does not reassign currentTime if it equals the last synced value', () => {
		let assigned = [];
		const media = make_media({ paused: true });
		let time = 0;
		Object.defineProperty(media, 'currentTime', {
			get: () => time,
			set: (x) => {
				assigned.push(x);
				time = x;
			}
		});
		const set = vi.fn();
		let v = 4;
		bind_current_time(media, () => v, set);
		const effect_fn = render_effect.mock.calls[0][0];

		effect_fn();
		expect(assigned).toEqual([4]);

		// media reports the same value -> set not called, and effect doesn't reassign
		timeupdate_cb(media)();
		expect(set).not.toHaveBeenCalled();
		effect_fn();
		expect(assigned).toEqual([4]);
	});

	it('does not write back to media after media reported a new time', () => {
		const media = make_media({ paused: true, currentTime: 9 });
		let v = 0;
		const set = vi.fn((x) => {
			v = x;
		});
		bind_current_time(media, () => v, set);
		timeupdate_cb(media)();
		expect(set).toHaveBeenCalledWith(9);

		media.currentTime = 9;
		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(9);
	});

	it('uses get as set when set is omitted', () => {
		const media = make_media({ paused: true, currentTime: 2 });
		const get = vi.fn(() => 0);
		bind_current_time(media, get);
		get.mockClear();

		timeupdate_cb(media)();
		expect(get).toHaveBeenCalledTimes(1);
		expect(get).toHaveBeenCalledWith(2);
	});

	it('teardown cancels the raf and removes the listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());
		const cb = timeupdate_cb(media);
		caf.mockClear();

		teardown.mock.calls[0][0]();

		expect(caf).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', cb);
	});

	it('teardown cancels the latest raf id after the loop advanced', () => {
		const media = make_media({ paused: false, currentTime: 1 });
		bind_current_time(media, () => 0, vi.fn());
		timeupdate_cb(media)(); // new raf id 2
		caf.mockClear();

		teardown.mock.calls[0][0]();
		expect(caf).toHaveBeenCalledWith(2);
	});
});
