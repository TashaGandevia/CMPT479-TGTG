import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({
	render_effects: [],
	teardowns: []
}));

vi.mock('../packages/svelte/src/internal/client/reactivity/effects.js', () => ({
	render_effect: (fn) => {
		state.render_effects.push(fn);
	},
	effect: (fn) => {
		state.render_effects.push(fn);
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
		paused: true,
		currentTime: 0,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		...props
	};
}

describe('bind_current_time', () => {
	let raf_id;
	let raf;
	let caf;

	beforeEach(() => {
		state.render_effects.length = 0;
		state.teardowns.length = 0;
		raf_id = 0;
		raf = vi.fn(() => ++raf_id);
		caf = vi.fn();
		vi.stubGlobal('requestAnimationFrame', raf);
		vi.stubGlobal('cancelAnimationFrame', caf);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('schedules an animation frame and listens to timeupdate', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());

		expect(raf).toHaveBeenCalledTimes(1);
		expect(media.addEventListener).toHaveBeenCalledTimes(1);
		expect(media.addEventListener.mock.calls[0][0]).toBe('timeupdate');
		expect(typeof media.addEventListener.mock.calls[0][1]).toBe('function');
		expect(state.render_effects.length).toBe(1);
		expect(state.teardowns.length).toBe(1);
	});

	it('sets media.currentTime from get() in the render effect', () => {
		const media = make_media();
		let current = 5;
		bind_current_time(media, () => current, vi.fn());

		state.render_effects[0]();
		expect(media.currentTime).toBe(5);

		current = 12.5;
		state.render_effects[0]();
		expect(media.currentTime).toBe(12.5);
	});

	it('converts the value from get() to a number', () => {
		const media = make_media();
		bind_current_time(media, () => '7', vi.fn());
		state.render_effects[0]();
		expect(media.currentTime).toBe(7);
	});

	it('does not set currentTime when get() yields NaN', () => {
		const media = make_media({ currentTime: 3 });
		bind_current_time(media, () => undefined, vi.fn());
		state.render_effects[0]();
		expect(media.currentTime).toBe(3);

		const media2 = make_media({ currentTime: 4 });
		bind_current_time(media2, () => 'abc', vi.fn());
		state.render_effects[1]();
		expect(media2.currentTime).toBe(4);
	});

	it('does not re-assign currentTime if the value did not change', () => {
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
		bind_current_time(media, () => 9, vi.fn());
		state.render_effects[0]();
		state.render_effects[0]();
		expect(writes).toBe(1);
		expect(time).toBe(9);
	});

	it('calls set with media.currentTime when the timeupdate callback fires', () => {
		const media = make_media({ currentTime: 2 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const callback = media.addEventListener.mock.calls[0][1];
		callback();
		expect(set).toHaveBeenCalledTimes(1);
		expect(set).toHaveBeenCalledWith(2);
	});

	it('does not call set again if currentTime did not change', () => {
		const media = make_media({ currentTime: 2 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const callback = media.addEventListener.mock.calls[0][1];
		callback();
		callback();
		expect(set).toHaveBeenCalledTimes(1);

		media.currentTime = 3;
		callback();
		expect(set).toHaveBeenCalledTimes(2);
		expect(set).toHaveBeenLastCalledWith(3);
	});

	it('does not call set if the value already matches what the effect applied', () => {
		const media = make_media();
		const set = vi.fn();
		bind_current_time(media, () => 8, set);
		state.render_effects[0]();

		const callback = media.addEventListener.mock.calls[0][1];
		callback();
		expect(set).not.toHaveBeenCalled();
	});

	it('cancels the pending frame and does not reschedule when paused', () => {
		const media = make_media({ paused: true });
		bind_current_time(media, () => 0, vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		const callback = media.addEventListener.mock.calls[0][1];
		callback();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(1);
	});

	it('reschedules the animation frame while playing', () => {
		const media = make_media({ paused: false });
		bind_current_time(media, () => 0, vi.fn());
		expect(raf).toHaveBeenCalledTimes(1);

		const callback = media.addEventListener.mock.calls[0][1];
		callback();
		expect(caf).toHaveBeenCalledWith(1);
		expect(raf).toHaveBeenCalledTimes(2);

		callback();
		expect(caf).toHaveBeenLastCalledWith(2);
		expect(raf).toHaveBeenCalledTimes(3);
	});

	it('uses the raf callback to propagate updates', () => {
		const media = make_media({ paused: false, currentTime: 1 });
		const set = vi.fn();
		bind_current_time(media, () => 0, set);

		const raf_callback = raf.mock.calls[0][0];
		raf_callback();
		expect(set).toHaveBeenCalledWith(1);
	});

	it('defaults set to get when set is omitted', () => {
		const media = make_media({ currentTime: 4 });
		const get = vi.fn(() => 0);
		bind_current_time(media, get);

		const callback = media.addEventListener.mock.calls[0][1];
		get.mockClear();
		callback();
		expect(get).toHaveBeenCalledWith(4);
	});

	it('cleans up on teardown', () => {
		const media = make_media();
		bind_current_time(media, () => 0, vi.fn());
		const callback = media.addEventListener.mock.calls[0][1];

		state.teardowns[0]();
		expect(caf).toHaveBeenCalledWith(1);
		expect(media.removeEventListener).toHaveBeenCalledWith('timeupdate', callback);
	});
});
