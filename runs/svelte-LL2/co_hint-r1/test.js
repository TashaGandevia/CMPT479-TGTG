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
		render_effect.mockReset();
		teardown.mockReset();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	function last_effect() {
		const calls = render_effect.mock.calls;
		return calls[calls.length - 1][0];
	}

	function last_teardown() {
		const calls = teardown.mock.calls;
		return calls[calls.length - 1][0];
	}

	function timeupdate_listener(media) {
		const call = media.addEventListener.mock.calls.find((c) => c[0] === 'timeupdate');
		return call && call[1];
	}

	it('requests an animation frame and registers a timeupdate listener', () => {
		const media = create_media();
		bind_current_time(media, vi.fn(), vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
		expect(render_effect).toHaveBeenCalledTimes(1);
		expect(teardown).toHaveBeenCalledTimes(1);
	});

	it('sets media.currentTime from the getter in the render effect', () => {
		const media = create_media();
		const get = vi.fn(() => 5);
		bind_current_time(media, get, vi.fn());

		last_effect()();
		expect(media.currentTime).toBe(5);
	});

	it('converts the getter value to a number', () => {
		const media = create_media();
		bind_current_time(media, () => '3.5', vi.fn());

		last_effect()();
		expect(media.currentTime).toBe(3.5);
	});

	it('does not set currentTime when the value is NaN', () => {
		const media = create_media({ currentTime: 7 });
		bind_current_time(media, () => undefined, vi.fn());

		last_effect()();
		expect(media.currentTime).toBe(7);

		const media2 = create_media({ currentTime: 7 });
		bind_current_time(media2, () => 'abc', vi.fn());
		last_effect()();
		expect(media2.currentTime).toBe(7);
	});

	it('calls set with currentTime on timeupdate when it changed', () => {
		const media = create_media({ currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, vi.fn(), set);

		const listener = timeupdate_listener(media);
		media.currentTime = 4;
		listener();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(4);

		// same value -> no second call
		listener();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 6;
		listener();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(6);
	});

	it('does not call set if currentTime equals the value written by the effect', () => {
		const media = create_media();
		const set = vi.fn();
		bind_current_time(media, () => 3, set);

		last_effect()();
		expect(media.currentTime).toBe(3);

		timeupdate_listener(media)();
		expect(set).not.toHaveBeenCalled();
	});

	it('does not re-set currentTime when the getter value equals the last known value', () => {
		const media = create_media();
		const set = vi.fn();
		bind_current_time(media, () => 9, set);

		media.currentTime = 9;
		timeupdate_listener(media)();
		expect(set).toHaveBeenCalledWith(9);

		// make currentTime differ to detect if effect writes it
		media.currentTime = 1;
		last_effect()();
		expect(media.currentTime).toBe(1);
	});

	it('keeps requesting animation frames while playing', () => {
		const media = create_media({ paused: false });
		bind_current_time(media, vi.fn(), vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		const [id, cb] = [...raf_callbacks.entries()][0];
		cb();

		expect(caf).toHaveBeenCalledWith(id);
		expect(raf).toHaveBeenCalledTimes(2);
	});

	it('does not request another frame while paused', () => {
		const media = create_media({ paused: true });
		bind_current_time(media, vi.fn(), vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		const cb = [...raf_callbacks.values()][0];
		cb();

		expect(caf).toHaveBeenCalled();
		expect(raf).toHaveBeenCalledTimes(1);
	});

	it('raf loop reports currentTime changes via set', () => {
		const media = create_media({ paused: false, currentTime: 0 });
		const set = vi.fn();
		bind_current_time(media, vi.fn(), set);

		media.currentTime = 2;
		[...raf_callbacks.values()][0]();
		expect(set).toHaveBeenCalledWith(2);

		media.currentTime = 3;
		[...raf_callbacks.values()][0]();
		expect(set).toHaveBeenLastCalledWith(3);
	});

	it('uses get as set when set is omitted', () => {
		const media = create_media({ currentTime: 0 });
		const get = vi.fn(() => undefined);
		bind_current_time(media, get);

		media.currentTime = 8;
		timeupdate_listener(media)();
		expect(get).toHaveBeenCalledWith(8);
	});

	it('teardown cancels the animation frame and removes the listener', () => {
		const media = create_media({ paused: false });
		bind_current_time(media, vi.fn(), vi.fn());
		const listener = timeupdate_listener(media);

		caf.mockClear();
		last_teardown()();

		expect(caf).toHaveBeenCalledTimes(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', listener);
	});
});
