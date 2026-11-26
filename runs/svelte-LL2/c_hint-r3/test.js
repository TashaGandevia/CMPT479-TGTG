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

function create_media({ paused = true, currentTime = 0 } = {}) {
	const sets = [];
	const listeners = {};
	const media = {
		paused,
		_time: currentTime,
		sets,
		listeners,
		get currentTime() {
			return this._time;
		},
		set currentTime(v) {
			sets.push(v);
			this._time = v;
		},
		addEventListener: vi.fn((name, fn) => {
			listeners[name] = fn;
		}),
		removeEventListener: vi.fn()
	};
	return media;
}

describe('bind_current_time', () => {
	let raf_queue;
	let next_id;
	let raf;
	let caf;

	beforeEach(() => {
		vi.mocked(render_effect).mockReset();
		vi.mocked(teardown).mockReset();
		raf_queue = new Map();
		next_id = 1;
		raf = vi.fn((cb) => {
			const id = next_id++;
			raf_queue.set(id, cb);
			return id;
		});
		caf = vi.fn((id) => {
			raf_queue.delete(id);
		});
		vi.stubGlobal('requestAnimationFrame', raf);
		vi.stubGlobal('cancelAnimationFrame', caf);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('requests an animation frame and listens to timeupdate on setup', () => {
		const media = create_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('calls set with currentTime when the callback runs and value changed', () => {
		const media = create_media({ paused: true, currentTime: 3 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		raf_queue.get(1)();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(3);

		// unchanged value => no further set
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(1);

		media._time = 4;
		media.listeners.timeupdate();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(4);
	});

	it('cancels previous frame and schedules a new one while playing', () => {
		const media = create_media({ paused: false, currentTime: 1 });
		bind_current_time(media, () => 0, vi.fn());

		raf_queue.get(1)();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);
	});

	it('does not schedule a new frame while paused', () => {
		const media = create_media({ paused: true, currentTime: 1 });
		bind_current_time(media, () => 0, vi.fn());

		media.listeners.timeupdate();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(1);
	});

	it('render effect sets media.currentTime from get()', () => {
		const media = create_media();
		let current = 5;
		bind_current_time(media, () => current, vi.fn());

		const effect_fn = vi.mocked(render_effect).mock.calls[0][0];
		effect_fn();
		expect(media.sets).toEqual([5]);

		// same value again: not reassigned
		effect_fn();
		expect(media.sets).toEqual([5]);

		current = 8;
		effect_fn();
		expect(media.sets).toEqual([5, 8]);
	});

	it('render effect converts to number and ignores NaN', () => {
		const media = create_media();
		let current = '7';
		bind_current_time(media, () => current, vi.fn());
		const effect_fn = vi.mocked(render_effect).mock.calls[0][0];

		effect_fn();
		expect(media.sets).toEqual([7]);

		current = 'abc';
		effect_fn();
		expect(media.sets).toEqual([7]);

		current = undefined;
		effect_fn();
		expect(media.sets).toEqual([7]);
	});

	it('does not reassign currentTime if the value equals the last value read from media', () => {
		const media = create_media({ paused: true, currentTime: 2 });
		bind_current_time(media, () => 2, vi.fn());

		media.listeners.timeupdate(); // value = 2
		const effect_fn = vi.mocked(render_effect).mock.calls[0][0];
		effect_fn();
		expect(media.sets).toEqual([]);
	});

	it('uses get as set when set is omitted', () => {
		const media = create_media({ paused: true, currentTime: 9 });
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		media.listeners.timeupdate();
		expect(get).toHaveBeenCalledWith(9);
	});

	it('teardown cancels the frame and removes the listener', () => {
		const media = create_media();
		bind_current_time(media, () => 0, vi.fn());
		const listener = media.listeners.timeupdate;

		const teardown_fn = vi.mocked(teardown).mock.calls[0][0];
		caf.mockClear();
		teardown_fn();

		expect(caf).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', listener);
	});
});
