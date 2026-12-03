import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({
	effects: [],
	teardowns: []
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (fn) => {
		state.effects.push(fn);
	},
	effect: (fn) => {
		state.effects.push(fn);
	},
	teardown: (fn) => {
		state.teardowns.push(fn);
	}
}));

vi.mock('../packages/svelte/src/internal/client/dom/elements/bindings/shared.js', () => ({
	listen: vi.fn()
}));

import { bind_current_time } from '../packages/svelte/src/internal/client/dom/elements/bindings/media.js';

function make_media(props = {}) {
	return {
		currentTime: 0,
		paused: true,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		...props
	};
}

describe('bind_current_time', () => {
	let raf_callbacks;
	let next_id;
	let raf;
	let caf;

	beforeEach(() => {
		state.effects.length = 0;
		state.teardowns.length = 0;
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

	it('requests an animation frame and registers a timeupdate listener', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledTimes(1);
		expect(media.addEventListener.mock.calls[0][0]).toBe('timeupdate');
		expect(typeof media.addEventListener.mock.calls[0][1]).toBe('function');
		expect(state.effects).toHaveLength(1);
		expect(state.teardowns).toHaveLength(1);
	});

	it('sets media.currentTime from get() in the render effect', () => {
		const media = make_media();
		let current = 5;
		bind_current_time(media, () => current, vi.fn());

		state.effects[0]();
		expect(media.currentTime).toBe(5);

		current = 12.5;
		state.effects[0]();
		expect(media.currentTime).toBe(12.5);
	});

	it('converts get() value using Number()', () => {
		const media = make_media();
		bind_current_time(media, () => '7', vi.fn());
		state.effects[0]();
		expect(media.currentTime).toBe(7);
	});

	it('does not set currentTime when value is NaN', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());
		state.effects[0]();
		expect(media.currentTime).toBe(3);
	});

	it('does not reassign currentTime when value is unchanged', () => {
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
		state.effects[0]();
		state.effects[0]();
		expect(writes).toBe(1);
		expect(time).toBe(4);
	});

	it('calls set with media.currentTime on timeupdate when it changed', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const handler = media.addEventListener.mock.calls[0][1];
		media.currentTime = 10;
		handler();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(10);

		// unchanged -> no extra call
		handler();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 11;
		handler();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(11);
	});

	it('does not call set when the value matches the one applied by the effect', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 5, set);
		state.effects[0]();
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

	it('cancels the previous frame and does not schedule another when paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => 0, vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		const handler = media.addEventListener.mock.calls[0][1];
		handler();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(1);
	});

	it('schedules another frame when not paused', () => {
		const media = make_media({ paused: false });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);
		expect(raf).toHaveBeenCalledTimes(1);

		media.currentTime = 1;
		// run the first raf callback
		raf_callbacks.get(1)();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenCalledWith(1);

		media.currentTime = 2;
		raf_callbacks.get(2)();
		expect(raf).toHaveBeenCalledTimes(3);
		expect(set).toHaveBeenLastCalledWith(2);
	});

	it('stops looping once media becomes paused', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());
		raf_callbacks.get(1)();
		expect(raf).toHaveBeenCalledTimes(2);

		media.paused = true;
		raf_callbacks.get(2)();
		expect(raf).toHaveBeenCalledTimes(2);
	});

	it('teardown cancels the animation frame and removes the listener', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());
		const handler = media.addEventListener.mock.calls[0][1];

		// advance loop so raf_id is 2
		raf_callbacks.get(1)();
		caf.mockClear();

		state.teardowns[0]();
		expect(caf).toHaveBeenCalledWith(2);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', handler);
	});
});
