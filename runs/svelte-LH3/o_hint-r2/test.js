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
		set_hydrate_node(undefined);
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			const b = document.createElement('b');
			parent.append(a, b);

			expect(child(parent, false)).toBe(a);
		});

		it('returns null when the node has no children', () => {
			const parent = document.createElement('div');
			expect(child(parent, false)).toBeNull();
		});

		it('returns a text first child when is_text is true, without modifying the DOM', () => {
			const parent = document.createElement('div');
			const t = document.createTextNode('hello');
			parent.append(t);

			expect(child(parent, true)).toBe(t);
			expect(parent.childNodes.length).toBe(1);
		});

		it('does not create nodes or change hydrate_node', () => {
			const parent = document.createElement('div');
			const marker = document.createElement('i');
			set_hydrate_node(marker);

			expect(child(parent, true)).toBeNull();
			expect(parent.childNodes.length).toBe(0);
			expect(hydrate_node).toBe(marker);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and sets it as hydrate_node', () => {
			const parent = document.createElement('div');
			const a = document.createElement('span');
			const b = document.createElement('b');
			parent.append(a, b);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result).toBe(a);
			expect(hydrate_node).toBe(a);
			expect(parent.childNodes.length).toBe(2);
		});

		it('uses hydrate_node rather than the passed node', () => {
			const hydrateParent = document.createElement('div');
			const inner = document.createElement('span');
			hydrateParent.append(inner);

			const other = document.createElement('div');
			other.append(document.createElement('p'));

			set_hydrating(true);
			set_hydrate_node(hydrateParent);

			expect(child(other, false)).toBe(inner);
			expect(hydrate_node).toBe(inner);
		});

		it('appends an empty text node when there is no child', () => {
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

		it('appends an empty text node when there is no child and is_text is true', () => {
			const parent = document.createElement('p');

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(result);
		});

		it('returns an existing text child when is_text is true', () => {
			const parent = document.createElement('p');
			const t = document.createTextNode('hello');
			parent.append(t);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result).toBe(t);
			expect(result.nodeValue).toBe('hello');
			expect(hydrate_node).toBe(t);
			expect(parent.childNodes.length).toBe(1);
		});

		it('inserts a new text node before a non-text first child when is_text is true', () => {
			const parent = document.createElement('div');
			const el = document.createElement('span');
			parent.append(el);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result).not.toBe(el);
			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(el);
			expect(parent.childNodes.length).toBe(2);
			expect(hydrate_node).toBe(result);
		});

		it('does not insert a text node for a non-text first child when is_text is false', () => {
			const parent = document.createElement('div');
			const el = document.createElement('span');
			parent.append(el);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, false);

			expect(result).toBe(el);
			expect(parent.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(el);
		});

		it('returns a text child as-is when is_text is false', () => {
			const parent = document.createElement('div');
			const t = document.createTextNode('abc');
			parent.append(t);

			set_hydrating(true);
			set_hydrate_node(parent);

			expect(child(parent, false)).toBe(t);
			expect(hydrate_node).toBe(t);
		});

		it('treats a comment first child as non-text when is_text is true', () => {
			const parent = document.createElement('div');
			const comment = document.createComment('x');
			parent.append(comment);

			set_hydrating(true);
			set_hydrate_node(parent);

			const result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent.firstChild).toBe(result);
			expect(result.nextSibling).toBe(comment);
			expect(hydrate_node).toBe(result);
		});
	});
});
