import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
	hydrating: false,
	get_first_child: null,
	clear_text_content: null,
	queue_micro_task: null
}));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', () => ({
	get hydrating() {
		return state.hydrating;
	}
}));

vi.mock('../packages/svelte/src/internal/client/dom/operations.js', () => {
	state.get_first_child = vi.fn();
	state.clear_text_content = vi.fn();
	return {
		get_first_child: state.get_first_child,
		clear_text_content: state.clear_text_content
	};
});

vi.mock('../packages/svelte/src/internal/client/dom/task.js', () => {
	state.queue_micro_task = vi.fn();
	return {
		queue_micro_task: state.queue_micro_task
	};
});

import { remove_textarea_child } from '../packages/svelte/src/internal/client/dom/elements/misc.js';

describe('remove_textarea_child', () => {
	beforeEach(() => {
		state.hydrating = false;
		state.get_first_child.mockReset();
		state.clear_text_content.mockReset();
	});

	it('clears the textarea content when hydrating and it has a child', () => {
		state.hydrating = true;
		const dom = {};
		state.get_first_child.mockReturnValue({ nodeType: 3 });

		remove_textarea_child(dom);

		expect(state.get_first_child).toHaveBeenCalledWith(dom);
		expect(state.clear_text_content).toHaveBeenCalledTimes(1);
		expect(state.clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does nothing when hydrating and there is no first child', () => {
		state.hydrating = true;
		state.get_first_child.mockReturnValue(null);

		remove_textarea_child({});

		expect(state.get_first_child).toHaveBeenCalledTimes(1);
		expect(state.clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating, even if there is a child', () => {
		state.hydrating = false;
		state.get_first_child.mockReturnValue({ nodeType: 3 });

		remove_textarea_child({});

		expect(state.clear_text_content).not.toHaveBeenCalled();
	});

	it('short-circuits and does not look up the child when not hydrating', () => {
		state.hydrating = false;

		remove_textarea_child({});

		expect(state.get_first_child).not.toHaveBeenCalled();
		expect(state.clear_text_content).not.toHaveBeenCalled();
	});

	it('returns undefined', () => {
		state.hydrating = true;
		state.get_first_child.mockReturnValue({});

		expect(remove_textarea_child({})).toBeUndefined();
	});

	it('treats a non-null falsy first child (e.g. undefined) as present', () => {
		state.hydrating = true;
		state.get_first_child.mockReturnValue(undefined);
		const dom = {};

		remove_textarea_child(dom);

		expect(state.clear_text_content).toHaveBeenCalledWith(dom);
	});
});
