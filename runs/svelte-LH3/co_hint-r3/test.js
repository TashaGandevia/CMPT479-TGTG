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
			const span = document.createElement('span');
			const b = document.createElement('b');
			parent.appendChild(span);
			parent.appendChild(b);

			expect(child(parent, false)).toBe(span);
		});

		it('returns null when the node has no children', () => {
			const parent = document.createElement('div');
			expect(child(parent, false)).toBeNull();
		});

		it('does not modify the DOM or the hydrate node', () => {
			const parent = document.createElement('div');
			const marker = document.createElement('i');
			set_hydrate_node(marker);

			const result = child(parent, true);

			expect(result).toBeNull();
			expect(parent.childNodes.length).toBe(0);
			expect(hydrate_node).toBe(marker);
		});

		it('returns a text first child when is_text is true', () => {
			const parent = document.createElement('div');
			const text = document.createTextNode('hello');
			parent.appendChild(text);

			expect(child(parent, true)).toBe(text);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and updates hydrate_node', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);
			parent.appendChild(document.createElement('b'));

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, false);

			expect(result).toBe(span);
			expect(hydrate_node).toBe(span);
		});

		it('uses hydrate_node rather than the node argument', () => {
			const hydrateParent = document.createElement('div');
			const hydrateChild = document.createElement('em');
			hydrateParent.appendChild(hydrateChild);

			const other = document.createElement('div');
			other.appendChild(document.createElement('strong'));

			set_hydrate_node(hydrateParent);
			set_hydrating(true);

			const result = child(other, false);

			expect(result).toBe(hydrateChild);
			expect(hydrate_node).toBe(hydrateChild);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const parent = document.createElement('p');
			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, false);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(result);
		});

		it('creates and appends an empty text node when there is no child and is_text is true', () => {
			const parent = document.createElement('p');
			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(result);
		});

		it('inserts a new text node before a non-text first child when is_text is true', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(span);
			expect(hydrate_node).toBe(result);
		});

		it('returns the existing text node when the first child is text and is_text is true', () => {
			const parent = document.createElement('div');
			const text = document.createTextNode('hello');
			parent.appendChild(text);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, true);

			expect(result).toBe(text);
			expect(result.nodeValue).toBe('hello');
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(text);
		});

		it('does not insert a text node when the first child is an element and is_text is false', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent);

			expect(result).toBe(span);
			expect(parent.childNodes.length).toBe(1);
		});
	});
});
