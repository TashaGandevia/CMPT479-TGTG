import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({ hydrating: false }));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', () => ({
	get hydrating() {
		return state.hydrating;
	}
}));

vi.mock('../packages/svelte/src/internal/client/dom/operations.js', () => ({
	clear_text_content: vi.fn(),
	get_first_child: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/dom/task.js', () => ({
	queue_micro_task: vi.fn()
}));

import { remove_textarea_child } from '../packages/svelte/src/internal/client/dom/elements/misc.js';
import {
	clear_text_content,
	get_first_child
} from '../packages/svelte/src/internal/client/dom/operations.js';

describe('remove_textarea_child', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		state.hydrating = false;
	});

	it('clears text content when hydrating and the element has a first child', () => {
		state.hydrating = true;
		const dom = { name: 'textarea' };
		get_first_child.mockReturnValue({ name: 'text' });

		const result = remove_textarea_child(dom);

		expect(result).toBeUndefined();
		expect(get_first_child).toHaveBeenCalledTimes(1);
		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does not clear when hydrating but the first child is null', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does not clear and does not look up the child when not hydrating', () => {
		state.hydrating = false;
		const dom = {};
		get_first_child.mockReturnValue({ name: 'text' });

		remove_textarea_child(dom);

		expect(get_first_child).not.toHaveBeenCalled();
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('treats an undefined first child as non-null (strict comparison)', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(undefined);

		remove_textarea_child(dom);

		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('reacts to changes of the hydrating flag between calls', () => {
		const dom = {};
		get_first_child.mockReturnValue({});

		state.hydrating = false;
		remove_textarea_child(dom);
		expect(clear_text_content).not.toHaveBeenCalled();

		state.hydrating = true;
		remove_textarea_child(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
	});
});
