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

function create_media(overrides = {}) {
	return {
		paused: false,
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
		next_id = 0;
		raf = vi.fn((cb) => {
			const id = ++next_id;
			raf_callbacks.set(id, cb);
			return id;
		});
		caf = vi.fn((id) => {
			raf_callbacks.delete(id);
		});
		vi.stubGlobal('requestAnimationFrame', raf);
		vi.stubGlobal('cancelAnimationFrame', caf);
		render_effect.mockReset();
		teardown.mockReset();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('schedules an animation frame and listens to timeupdate', () => {
		const media = create_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('sets media.currentTime from the getter in the render effect', () => {
		const media = create_media();
		bind_current_time(media, () => 5, vi.fn());

		const effect_fn = render_effect.mock.calls[0][0];
		effect_fn();
		expect(media.currentTime).toBe(5);
	});

	it('coerces the getter value to a number', () => {
		const media = create_media();
		bind_current_time(media, () => '7.5', vi.fn());

		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(7.5);
	});

	it('does not set currentTime when the getter yields NaN', () => {
		const media = create_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());

		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(3);
	});

	it('calls the setter with currentTime from the raf callback', () => {
		const media = create_media({ currentTime: 2 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		raf_callbacks.get(1)();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(2);
	});

	it('keeps requesting frames while the media is playing', () => {
		const media = create_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());

		raf_callbacks.get(1)();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);
	});

	it('does not request another frame when paused', () => {
		const media = create_media({ paused: true, currentTime: 4 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		raf_callbacks.get(1)();
		expect(raf).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(4);
	});

	it('does not call set again when the value is unchanged', () => {
		const media = create_media({ paused: true, currentTime: 4 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		cb();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 6;
		cb();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(6);
	});

	it('does not call set when media time equals value just written by the effect', () => {
		const media = create_media({ paused: true });
		const set = vi.fn();
		bind_current_time(media, () => 5, set);

		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(5);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(set).not.toHaveBeenCalled();
	});

	it('does not rewrite currentTime when getter matches the last known value', () => {
		const media = create_media({ paused: true, currentTime: 4 });
		const set = vi.fn();
		bind_current_time(media, () => 4, set);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();

		media.currentTime = 100;
		render_effect.mock.calls[0][0]();
		expect(media.currentTime).toBe(100);
	});

	it('uses get as the setter when set is omitted', () => {
		const media = create_media({ paused: true, currentTime: 9 });
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		const cb = media.addEventListener.mock.calls[0][1];
		cb();
		expect(get).toHaveBeenCalledWith(9);
	});

	it('cleans up on teardown', () => {
		const media = create_media();
		bind_current_time(media, () => 0, vi.fn());

		const cb = media.addEventListener.mock.calls[0][1];
		const teardown_fn = teardown.mock.calls[0][0];
		teardown_fn();

		expect(caf).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', cb);
	});

	it('cancels the most recent frame on teardown', () => {
		const media = create_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());

		raf_callbacks.get(1)(); // schedules frame 2
		caf.mockClear();
		teardown.mock.calls[0][0]();
		expect(caf).toHaveBeenCalledWith(2);
	});
});
