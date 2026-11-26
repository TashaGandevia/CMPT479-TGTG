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

	it('clears text content when hydrating and the element has a child', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue({});

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does nothing when hydrating and the element has no child', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating, even if there is a child', () => {
		state.hydrating = false;
		const dom = {};
		get_first_child.mockReturnValue({});

		remove_textarea_child(dom);

		expect(get_first_child).not.toHaveBeenCalled();
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('returns undefined', () => {
		state.hydrating = true;
		get_first_child.mockReturnValue({});
		expect(remove_textarea_child({})).toBeUndefined();
	});
});
