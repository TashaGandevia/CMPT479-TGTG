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
		set_hydrate_node(/** @type {any} */ (undefined));
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			const p = document.createElement('p');
			div.appendChild(span);
			div.appendChild(p);

			expect(child(div, false)).toBe(span);
		});

		it('returns null when the node has no children', () => {
			const div = document.createElement('div');
			expect(child(div, false)).toBe(null);
			expect(child(div, true)).toBe(null);
		});

		it('does not modify the DOM or the hydrate node', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			div.appendChild(span);

			const result = child(div, true);

			expect(result).toBe(span);
			expect(div.childNodes.length).toBe(1);
			expect(hydrate_node).not.toBe(span);
		});
	});

	describe('when hydrating', () => {
		it('creates and appends an empty text node when there are no children', () => {
			const p = document.createElement('p');
			set_hydrating(true);
			set_hydrate_node(p);

			const result = child(p, true);

			expect(result.nodeType).toBe(3);
			expect(/** @type {Text} */ (result).data).toBe('');
			expect(p.firstChild).toBe(result);
			expect(p.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(result);
		});

		it('also appends a text node when there are no children and is_text is false', () => {
			const p = document.createElement('p');
			set_hydrating(true);
			set_hydrate_node(p);

			const result = child(p, false);

			expect(result.nodeType).toBe(3);
			expect(p.firstChild).toBe(result);
			expect(hydrate_node).toBe(result);
		});

		it('returns the existing first child and updates hydrate_node', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			div.appendChild(span);
			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(div, false);

			expect(result).toBe(span);
			expect(hydrate_node).toBe(span);
			expect(div.childNodes.length).toBe(1);
		});

		it('returns a non-text first child unchanged when is_text is false', () => {
			const div = document.createElement('div');
			const comment = document.createComment('x');
			div.appendChild(comment);
			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(div, false);

			expect(result).toBe(comment);
			expect(hydrate_node).toBe(comment);
		});

		it('inserts a new text node before a non-text first child when is_text is true', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			div.appendChild(span);
			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(div, true);

			expect(result).not.toBe(span);
			expect(result.nodeType).toBe(3);
			expect(/** @type {Text} */ (result).data).toBe('');
			expect(div.firstChild).toBe(result);
			expect(result.nextSibling).toBe(span);
			expect(div.childNodes.length).toBe(2);
			expect(hydrate_node).toBe(result);
		});

		it('returns the existing text node when is_text is true and the first child is text', () => {
			const div = document.createElement('div');
			const text = document.createTextNode('hello');
			div.appendChild(text);
			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(div, true);

			expect(result).toBe(text);
			expect(hydrate_node).toBe(text);
			expect(div.childNodes.length).toBe(1);
		});

		it('returns an existing text node when is_text is false', () => {
			const div = document.createElement('div');
			const text = document.createTextNode('hello');
			div.appendChild(text);
			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(div, false);

			expect(result).toBe(text);
			expect(hydrate_node).toBe(text);
		});
	});
});
