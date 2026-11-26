// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import {
	hydrate_node,
	set_hydrate_node,
	set_hydrating
} from '../packages/svelte/src/internal/client/dom/hydration.js';

describe('child', () => {
	beforeAll(() => {
		init_operations();
	});

	afterEach(() => {
		set_hydrating(false);
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			const b = document.createElement('b');
			parent.appendChild(a);
			parent.appendChild(b);

			expect(child(parent, false)).toBe(a);
		});

		it('returns null when the node has no children', () => {
			const parent = document.createElement('div');
			expect(child(parent, false)).toBe(null);
		});

		it('does not modify the DOM, even if is_text is true', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			parent.appendChild(a);

			expect(child(parent, true)).toBe(a);
			expect(parent.childNodes.length).toBe(1);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child and sets it as hydrate_node', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			const b = document.createElement('b');
			parent.appendChild(a);
			parent.appendChild(b);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result).toBe(a);
			expect(hydrate_node).toBe(a);
			expect(parent.childNodes.length).toBe(2);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const parent = document.createElement('p');

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(result);
		});

		it('creates an empty text node when there is no child and is_text is true', () => {
			const parent = document.createElement('p');

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(hydrate_node).toBe(result);
		});

		it('inserts a text node before a non-text child when is_text is true', () => {
			const parent = document.createElement('div');
			const el = document.createElement('span');
			parent.appendChild(el);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(el);
			expect(parent.childNodes.length).toBe(2);
			expect(hydrate_node).toBe(result);
		});

		it('returns an existing text child when is_text is true', () => {
			const parent = document.createElement('div');
			const text = document.createTextNode('hello');
			parent.appendChild(text);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result).toBe(text);
			expect(result.nodeValue).toBe('hello');
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(text);
		});

		it('does not insert a text node for a non-text child when is_text is false', () => {
			const parent = document.createElement('div');
			const el = document.createElement('span');
			parent.appendChild(el);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result).toBe(el);
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(el);
		});
	});
});
