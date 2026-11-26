import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({ hydrating: false }));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', () => ({
	get hydrating() {
		return state.hydrating;
	}
}));

vi.mock('../packages/svelte/src/internal/client/dom/operations.js', () => ({
	get_first_child: vi.fn(),
	clear_text_content: vi.fn()
}));

vi.mock('../packages/svelte/src/internal/client/dom/task.js', () => ({
	queue_micro_task: vi.fn()
}));

import { remove_textarea_child } from '../packages/svelte/src/internal/client/dom/elements/misc.js';
import {
	get_first_child,
	clear_text_content
} from '../packages/svelte/src/internal/client/dom/operations.js';

describe('remove_textarea_child', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		state.hydrating = false;
	});

	it('clears text content when hydrating and the element has a first child', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue({ nodeType: 3 });

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does not clear when hydrating and the first child is null', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating', () => {
		state.hydrating = false;
		const dom = {};
		get_first_child.mockReturnValue({ nodeType: 3 });

		remove_textarea_child(dom);

		expect(get_first_child).not.toHaveBeenCalled();
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('treats a non-null (e.g. undefined) first child as present when hydrating', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(undefined);

		remove_textarea_child(dom);

		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('returns undefined', () => {
		state.hydrating = true;
		get_first_child.mockReturnValue({});
		expect(remove_textarea_child({})).toBeUndefined();
	});
});
