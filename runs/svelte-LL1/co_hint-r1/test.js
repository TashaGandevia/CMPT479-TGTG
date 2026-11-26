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
		vi.mocked(clear_text_content).mockReset();
		vi.mocked(get_first_child).mockReset();
	});

	it('clears the text content when hydrating and the textarea has a child', () => {
		state.hydrating = true;
		const dom = { name: 'textarea' };
		vi.mocked(get_first_child).mockReturnValue({ name: 'text' });

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledTimes(1);
		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does nothing when hydrating and the textarea has no first child', () => {
		state.hydrating = true;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating, without even checking the first child', () => {
		state.hydrating = false;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue({ name: 'text' });

		remove_textarea_child(dom);

		expect(get_first_child).not.toHaveBeenCalled();
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('treats an undefined first child as non-null (strict comparison)', () => {
		state.hydrating = true;
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue(undefined);

		remove_textarea_child(dom);

		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('returns undefined', () => {
		state.hydrating = true;
		vi.mocked(get_first_child).mockReturnValue({});
		expect(remove_textarea_child({})).toBeUndefined();
	});
});
