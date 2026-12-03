import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
	hydrating: false,
	get_first_child: null,
	clear_text_content: null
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

vi.mock('../packages/svelte/src/internal/client/task.js', () => ({
	queue_micro_task: vi.fn()
}));

import { remove_textarea_child } from '../packages/svelte/src/internal/client/dom/elements/misc.js';

describe('remove_textarea_child', () => {
	beforeEach(() => {
		state.hydrating = false;
		state.get_first_child.mockReset();
		state.clear_text_content.mockReset();
	});

	it('clears the text content when hydrating and the element has a first child', () => {
		state.hydrating = true;
		state.get_first_child.mockReturnValue({ nodeType: 3 });
		const dom = { tag: 'textarea' };

		const result = remove_textarea_child(dom);

		expect(state.get_first_child).toHaveBeenCalledTimes(1);
		expect(state.get_first_child).toHaveBeenCalledWith(dom);
		expect(state.clear_text_content).toHaveBeenCalledTimes(1);
		expect(state.clear_text_content).toHaveBeenCalledWith(dom);
		expect(result).toBeUndefined();
	});

	it('does not clear when hydrating but the element has no first child', () => {
		state.hydrating = true;
		state.get_first_child.mockReturnValue(null);
		const dom = {};

		remove_textarea_child(dom);

		expect(state.get_first_child).toHaveBeenCalledWith(dom);
		expect(state.clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating, even if there is a first child', () => {
		state.hydrating = false;
		state.get_first_child.mockReturnValue({ nodeType: 3 });

		const result = remove_textarea_child({});

		expect(state.clear_text_content).not.toHaveBeenCalled();
		expect(state.get_first_child).not.toHaveBeenCalled();
		expect(result).toBeUndefined();
	});

	it('clears when the first child is a non-null falsy-like value (strict null check)', () => {
		state.hydrating = true;
		state.get_first_child.mockReturnValue(undefined);
		const dom = {};

		remove_textarea_child(dom);

		expect(state.clear_text_content).toHaveBeenCalledWith(dom);
	});
});
