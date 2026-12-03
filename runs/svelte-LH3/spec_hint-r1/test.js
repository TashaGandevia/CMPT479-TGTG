// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({ hydrating: false, node: null }));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', async (importOriginal) => {
	const actual = await importOriginal();
	return {
		...actual,
		get hydrating() {
			return state.hydrating;
		},
		get hydrate_node() {
			return state.node;
		},
		set_hydrate_node: vi.fn((node) => {
			state.node = node;
		})
	};
});

import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import { set_hydrate_node } from '../packages/svelte/src/internal/client/dom/hydration.js';

describe('child', () => {
	beforeAll(() => {
		init_operations();
	});

	beforeEach(() => {
		state.hydrating = false;
		state.node = null;
		vi.mocked(set_hydrate_node).mockClear();
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const parent = document.createElement('div');
			parent.innerHTML = '<span></span><b></b>';
			expect(child(parent, false)).toBe(parent.firstChild);
		});

		it('returns null when there are no children', () => {
			const parent = document.createElement('div');
			expect(child(parent, false)).toBeNull();
		});

		it('does not touch the hydrate node or the DOM', () => {
			const parent = document.createElement('div');
			parent.innerHTML = '<span></span>';
			child(parent, true);
			expect(set_hydrate_node).not.toHaveBeenCalled();
			expect(parent.childNodes.length).toBe(1);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and sets it as hydrate node', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);
			state.hydrating = true;
			state.node = parent;

			const result = child(parent, false);

			expect(result).toBe(span);
			expect(set_hydrate_node).toHaveBeenCalledWith(span);
			expect(state.node).toBe(span);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const parent = document.createElement('p');
			state.hydrating = true;
			state.node = parent;

			const result = child(parent, false);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(set_hydrate_node).toHaveBeenCalledWith(result);
		});

		it('creates an empty text node when there is no child and is_text is true', () => {
			const parent = document.createElement('p');
			state.hydrating = true;
			state.node = parent;

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(state.node).toBe(result);
		});

		it('inserts a text node before a non-text first child when is_text is true', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);
			state.hydrating = true;
			state.node = parent;

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(span);
			expect(set_hydrate_node).toHaveBeenCalledWith(result);
			expect(state.node).toBe(result);
		});

		it('returns an existing text child when is_text is true', () => {
			const parent = document.createElement('div');
			const text = document.createTextNode('hello');
			parent.appendChild(text);
			state.hydrating = true;
			state.node = parent;

			const result = child(parent, true);

			expect(result).toBe(text);
			expect(result.nodeValue).toBe('hello');
			expect(parent.childNodes.length).toBe(1);
			expect(set_hydrate_node).toHaveBeenCalledWith(text);
		});

		it('does not insert a text node for non-text child when is_text is false', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);
			state.hydrating = true;
			state.node = parent;

			child(parent, false);

			expect(parent.childNodes.length).toBe(1);
			expect(parent.firstChild).toBe(span);
		});
	});
});
