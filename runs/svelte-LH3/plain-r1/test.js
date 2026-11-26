// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import * as hydration from '../packages/svelte/src/internal/client/dom/hydration.js';

describe('child', () => {
	beforeAll(() => {
		init_operations();
	});

	afterEach(() => {
		hydration.set_hydrating(false);
		hydration.set_hydrate_node(/** @type {any} */ (undefined));
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			const b = document.createElement('b');
			parent.append(a, b);

			expect(child(parent, false)).toBe(a);
		});

		it('returns null if the node has no children', () => {
			const parent = document.createElement('div');
			expect(child(parent, false)).toBeNull();
		});

		it('does not modify the DOM or hydrate_node', () => {
			const parent = document.createElement('div');
			const other = document.createElement('p');
			hydration.set_hydrate_node(other);

			expect(child(parent, true)).toBeNull();
			expect(parent.childNodes.length).toBe(0);
			expect(hydration.hydrate_node).toBe(other);
		});

		it('returns a non-text first child even if is_text is true', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			parent.appendChild(a);

			expect(child(parent, true)).toBe(a);
			expect(parent.childNodes.length).toBe(1);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and sets it as hydrate_node', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			const b = document.createElement('b');
			parent.append(a, b);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result).toBe(a);
			expect(hydration.hydrate_node).toBe(a);
			expect(parent.childNodes.length).toBe(2);
		});

		it('uses hydrate_node rather than the passed node to find the child', () => {
			const passed = document.createElement('div');
			passed.appendChild(document.createElement('i'));
			const parent = document.createElement('div');
			const a = document.createElement('span');
			parent.appendChild(a);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			expect(child(passed, false)).toBe(a);
			expect(hydration.hydrate_node).toBe(a);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const parent = document.createElement('p');

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('creates and appends an empty text node when there is no child and is_text is true', () => {
			const parent = document.createElement('p');

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.childNodes.length).toBe(1);
			expect(parent.firstChild).toBe(result);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('returns an existing text child when is_text is true', () => {
			const parent = document.createElement('p');
			const text = document.createTextNode('hello');
			parent.appendChild(text);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result).toBe(text);
			expect(result.nodeValue).toBe('hello');
			expect(parent.childNodes.length).toBe(1);
			expect(hydration.hydrate_node).toBe(text);
		});

		it('returns an existing text child when is_text is false', () => {
			const parent = document.createElement('p');
			const text = document.createTextNode('hello');
			parent.appendChild(text);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			expect(child(parent, false)).toBe(text);
			expect(hydration.hydrate_node).toBe(text);
		});

		it('inserts an empty text node before a non-text child when is_text is true', () => {
			const parent = document.createElement('div');
			const el = document.createElement('span');
			parent.appendChild(el);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result).not.toBe(el);
			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.childNodes.length).toBe(2);
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(el);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('inserts an empty text node before a comment child when is_text is true', () => {
			const parent = document.createElement('div');
			const comment = document.createComment('x');
			parent.appendChild(comment);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(comment);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('merges adjacent text nodes when the first text child is large and is_text is true', () => {
			const parent = document.createElement('div');
			const big = document.createTextNode('a'.repeat(65536));
			const extra = document.createTextNode('tail');
			parent.append(big, extra);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result).toBe(big);
			expect(parent.childNodes.length).toBe(1);
			expect(result.nodeValue).toBe('a'.repeat(65536) + 'tail');
			expect(hydration.hydrate_node).toBe(big);
		});

		it('does not merge adjacent text nodes when is_text is false', () => {
			const parent = document.createElement('div');
			const big = document.createTextNode('a'.repeat(65536));
			const extra = document.createTextNode('tail');
			parent.append(big, extra);

			hydration.set_hydrating(true);
			hydration.set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result).toBe(big);
			expect(parent.childNodes.length).toBe(2);
			expect(result.nodeValue).toBe('a'.repeat(65536));
		});
	});
});
