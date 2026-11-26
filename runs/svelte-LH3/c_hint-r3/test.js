// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import {
	hydrate_node,
	set_hydrate_node,
	set_hydrating
} from '../packages/svelte/src/internal/client/dom/hydration.js';
import * as hydration from '../packages/svelte/src/internal/client/dom/hydration.js';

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
			const text = document.createTextNode('hello');
			parent.appendChild(span);
			parent.appendChild(text);

			expect(child(parent, false)).toBe(span);
		});

		it('returns null when the node has no children', () => {
			const parent = document.createElement('div');
			expect(child(parent, false)).toBe(null);
		});

		it('does not modify the DOM or the hydrate node', () => {
			const parent = document.createElement('div');
			const marker = document.createElement('i');
			set_hydrate_node(marker);

			const result = child(parent, true);

			expect(result).toBe(null);
			expect(parent.childNodes.length).toBe(0);
			expect(hydration.hydrate_node).toBe(marker);
		});
	});

	describe('when hydrating', () => {
		it('returns the existing first child and sets it as hydrate node', () => {
			const parent = document.createElement('p');
			const text = document.createTextNode('content');
			parent.appendChild(text);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, false);

			expect(result).toBe(text);
			expect(hydration.hydrate_node).toBe(text);
			expect(parent.childNodes.length).toBe(1);
		});

		it('returns an existing element child when is_text is false', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, false);

			expect(result).toBe(span);
			expect(hydration.hydrate_node).toBe(span);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const parent = document.createElement('p');

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, false);

			expect(result.nodeType).toBe(3);
			expect(result.data).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('creates an empty text node when there is no child and is_text is true', () => {
			const parent = document.createElement('p');

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('inserts a text node before a non-text child when is_text is true', () => {
			const parent = document.createElement('div');
			const span = document.createElement('span');
			parent.appendChild(span);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(result.data).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(span);
			expect(parent.childNodes.length).toBe(2);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('returns the existing text child when is_text is true', () => {
			const parent = document.createElement('div');
			const text = document.createTextNode('abc');
			parent.appendChild(text);

			set_hydrate_node(parent);
			set_hydrating(true);

			const result = child(parent, true);

			expect(result).toBe(text);
			expect(result.data).toBe('abc');
			expect(hydration.hydrate_node).toBe(text);
		});

		it('uses the hydrate node rather than the passed node as the parent', () => {
			const hydrateParent = document.createElement('div');
			const other = document.createElement('div');
			const text = document.createTextNode('x');
			hydrateParent.appendChild(text);
			other.appendChild(document.createElement('b'));

			set_hydrate_node(hydrateParent);
			set_hydrating(true);

			const result = child(other, false);

			expect(result).toBe(text);
			expect(other.childNodes.length).toBe(1);
		});
	});
});
