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
		state.hydrating = false;
		vi.clearAllMocks();
	});

	it('clears the textarea content when hydrating and it has a child', () => {
		state.hydrating = true;
		const dom = { id: 'textarea' };
		get_first_child.mockReturnValue({ nodeType: 3 });

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does not clear when hydrating but there is no first child', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating, even if there is a child', () => {
		state.hydrating = false;
		get_first_child.mockReturnValue({ nodeType: 3 });

		remove_textarea_child({});

		expect(clear_text_content).not.toHaveBeenCalled();
		expect(get_first_child).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating and there is no child', () => {
		state.hydrating = false;
		get_first_child.mockReturnValue(null);

		remove_textarea_child({});

		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('treats any non-null first child as present', () => {
		state.hydrating = true;
		const dom = {};
		get_first_child.mockReturnValue(0);

		remove_textarea_child(dom);

		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('returns undefined', () => {
		state.hydrating = true;
		get_first_child.mockReturnValue({});

		expect(remove_textarea_child({})).toBeUndefined();
	});
});
