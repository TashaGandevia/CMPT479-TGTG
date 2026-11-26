import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const effects = vi.hoisted(() => ({
	render_effects: [],
	teardowns: []
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: vi.fn((fn) => {
		effects.render_effects.push(fn);
	}),
	effect: vi.fn((fn) => {
		fn();
	}),
	teardown: vi.fn((fn) => {
		effects.teardowns.push(fn);
	})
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
		effects.render_effects.length = 0;
		effects.teardowns.length = 0;
		raf_callbacks = new Map();
		next_id = 0;
		vi.stubGlobal(
			'requestAnimationFrame',
			vi.fn((cb) => {
				const id = ++next_id;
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
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('requests an animation frame and listens to timeupdate', () => {
		const media = make_media();
		bind_current_time(media, () => 0, () => {});

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledWith('timeupdate', expect.any(Function));
	});

	it('calls set when the media currentTime changes (via timeupdate)', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 3.5;
		handler();

		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(3.5);
	});

	it('does not call set again if currentTime did not change', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 2;
		handler();
		handler();

		expect(set).toHaveBeenCalledTimes(1);
	});

	it('does not schedule another frame while paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => 0, vi.fn());
		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

		const handler = media.addEventListener.mock.calls[0][1];
		handler();

		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
		expect(cancelAnimationFrame).toHaveBeenCalledTimes(1);
	});

	it('keeps scheduling frames while playing', () => {
		const media = make_media({ paused: false });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);
		expect(requestAnimationFrame).toHaveBeenCalledTimes(1);

		const first = raf_callbacks.get(1);
		media.currentTime = 1;
		first();

		expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenCalledWith(1);

		const second = raf_callbacks.get(2);
		media.currentTime = 2;
		second();

		expect(requestAnimationFrame).toHaveBeenCalledTimes(3);
		expect(set).toHaveBeenLastCalledWith(2);
	});

	it('cancels the previous frame before handling the callback', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());

		const handler = media.addEventListener.mock.calls[0][1];
		handler();

		expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
	});

	it('writes the value from get() to media.currentTime in the render effect', () => {
		const media = make_media();
		bind_current_time(media, () => 10, vi.fn());

		expect(effects.render_effects).toHaveLength(1);
		effects.render_effects[0]();

		expect(media.currentTime).toBe(10);
	});

	it('coerces the value from get() to a number', () => {
		const media = make_media();
		bind_current_time(media, () => '7', vi.fn());
		effects.render_effects[0]();

		expect(media.currentTime).toBe(7);
	});

	it('ignores NaN values from get()', () => {
		const media = make_media({ currentTime: 4 });
		bind_current_time(media, () => undefined, vi.fn());
		effects.render_effects[0]();

		expect(media.currentTime).toBe(4);
	});

	it('does not reassign currentTime if value equals the last seen value', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 5, set);

		// Media reports 5 first, so internal value becomes 5
		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 5;
		handler();

		// Now track assignments
		const setter = vi.fn();
		let current = 5;
		Object.defineProperty(media, 'currentTime', {
			get: () => current,
			set: (v) => {
				setter(v);
				current = v;
			}
		});

		effects.render_effects[0]();
		expect(setter).not.toHaveBeenCalled();
	});

	it('does not call set after the effect writes the same value to media', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 8, set);

		effects.render_effects[0]();
		expect(media.currentTime).toBe(8);

		const handler = media.addEventListener.mock.calls[0][1];
		handler();

		expect(set).not.toHaveBeenCalled();
	});

	it('uses get as set when set is not provided', () => {
		const media = make_media();
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 9;
		handler();

		expect(get).toHaveBeenCalledWith(9);
	});

	it('cleans up on teardown', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		const handler = media.addEventListener.mock.calls[0][1];
		expect(effects.teardowns).toHaveLength(1);

		effects.teardowns[0]();

		expect(cancelAnimationFrame).toHaveBeenCalled();
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', handler);
	});
});
