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

vi.mock('../packages/svelte/src/internal/client/task.js', () => ({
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
		vi.mocked(clear_text_content).mockReset();
		vi.mocked(get_first_child).mockReset();
	});

	it('clears text content when hydrating and the textarea has a child', () => {
		state.hydrating = true;
		const dom = { id: 'textarea' };
		vi.mocked(get_first_child).mockReturnValue({ nodeType: 3 });

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does not clear when hydrating but there is no first child', () => {
		state.hydrating = true;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating, even if there is a child', () => {
		state.hydrating = false;
		vi.mocked(get_first_child).mockReturnValue({ nodeType: 3 });

		remove_textarea_child({});

		expect(clear_text_content).not.toHaveBeenCalled();
		// short-circuit: child lookup is skipped
		expect(get_first_child).not.toHaveBeenCalled();
	});

	it('returns undefined', () => {
		state.hydrating = true;
		vi.mocked(get_first_child).mockReturnValue({});
		expect(remove_textarea_child({})).toBeUndefined();
	});

	it('treats a falsy but non-null first child (undefined) as a child', () => {
		state.hydrating = true;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue(undefined);

		remove_textarea_child(dom);

		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});
});
