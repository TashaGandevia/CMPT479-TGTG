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
		state.hydrating = false;
		vi.mocked(get_first_child).mockReset();
		vi.mocked(clear_text_content).mockReset();
	});

	it('does nothing when not hydrating', () => {
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue({});
		remove_textarea_child(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
		expect(get_first_child).not.toHaveBeenCalled();
	});

	it('clears the text content when hydrating and the element has a child', () => {
		state.hydrating = true;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue({ nodeType: 3 });
		remove_textarea_child(dom);
		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does not clear when hydrating and the first child is null', () => {
		state.hydrating = true;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue(null);
		remove_textarea_child(dom);
		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('reacts to changes of the hydrating flag between calls', () => {
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue({});

		remove_textarea_child(dom);
		expect(clear_text_content).not.toHaveBeenCalled();

		state.hydrating = true;
		remove_textarea_child(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);

		state.hydrating = false;
		remove_textarea_child(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
	});

	it('returns undefined', () => {
		state.hydrating = true;
		vi.mocked(get_first_child).mockReturnValue({});
		expect(remove_textarea_child({})).toBeUndefined();
	});
});
