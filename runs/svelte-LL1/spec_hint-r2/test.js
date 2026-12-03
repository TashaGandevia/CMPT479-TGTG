import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../packages/svelte/src/internal/client/dom/operations.js', () => ({
	clear_text_content: vi.fn(),
	get_first_child: vi.fn(),
	get_next_sibling: vi.fn()
}));

import { remove_textarea_child } from '../packages/svelte/src/internal/client/dom/elements/misc.js';
import { set_hydrating } from '../packages/svelte/src/internal/client/dom/hydration.js';
import {
	clear_text_content,
	get_first_child
} from '../packages/svelte/src/internal/client/dom/operations.js';

describe('remove_textarea_child', () => {
	beforeEach(() => {
		vi.mocked(clear_text_content).mockReset();
		vi.mocked(get_first_child).mockReset();
	});

	afterEach(() => {
		set_hydrating(false);
	});

	it('clears the text content when hydrating and the element has a child', () => {
		set_hydrating(true);
		const dom = { name: 'textarea' };
		vi.mocked(get_first_child).mockReturnValue({ name: 'text' });

		const result = remove_textarea_child(dom);

		expect(result).toBeUndefined();
		expect(get_first_child).toHaveBeenCalledTimes(1);
		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).toHaveBeenCalledTimes(1);
		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});

	it('does not clear when hydrating but the element has no first child', () => {
		set_hydrating(true);
		const dom = { name: 'textarea' };
		vi.mocked(get_first_child).mockReturnValue(null);

		remove_textarea_child(dom);

		expect(get_first_child).toHaveBeenCalledWith(dom);
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('does nothing when not hydrating (and does not inspect the child)', () => {
		set_hydrating(false);
		const dom = { name: 'textarea' };
		vi.mocked(get_first_child).mockReturnValue({ name: 'text' });

		remove_textarea_child(dom);

		expect(get_first_child).not.toHaveBeenCalled();
		expect(clear_text_content).not.toHaveBeenCalled();
	});

	it('treats only null as "no child" (other falsy values still trigger clearing)', () => {
		set_hydrating(true);
		const dom = {};
		vi.mocked(get_first_child).mockReturnValue(undefined);

		remove_textarea_child(dom);

		expect(clear_text_content).toHaveBeenCalledWith(dom);
	});
});
