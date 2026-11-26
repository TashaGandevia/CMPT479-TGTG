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
			div.appendChild(span);
			div.appendChild(document.createElement('b'));

			expect(child(div, false)).toBe(span);
		});

		it('returns null for an element without children and does not create any', () => {
			const div = document.createElement('div');

			expect(child(div, false)).toBeNull();
			expect(div.childNodes.length).toBe(0);
		});

		it('returns a non-text first child even when is_text is true, without modifying the DOM', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			div.appendChild(span);

			expect(child(div, true)).toBe(span);
			expect(div.childNodes.length).toBe(1);
		});

		it('does not change hydrate_node', () => {
			const div = document.createElement('div');
			div.appendChild(document.createElement('span'));
			const marker = document.createElement('i');
			set_hydrate_node(marker);

			child(div, false);

			expect(hydrate_node).toBe(marker);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and sets hydrate_node to it', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			div.appendChild(span);
			div.appendChild(document.createElement('b'));

			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(/** @type {any} */ (null), false);

			expect(result).toBe(span);
			expect(hydrate_node).toBe(span);
			expect(div.childNodes.length).toBe(2);
		});

		it('creates and appends an empty text node when there is no child', () => {
			const p = document.createElement('p');

			set_hydrating(true);
			set_hydrate_node(p);

			const result = child(/** @type {any} */ (null), false);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(p.childNodes.length).toBe(1);
			expect(p.firstChild).toBe(result);
			expect(hydrate_node).toBe(result);
		});

		it('creates an empty text node when there is no child and is_text is true', () => {
			const p = document.createElement('p');

			set_hydrating(true);
			set_hydrate_node(p);

			const result = child(/** @type {any} */ (null), true);

			expect(result.nodeType).toBe(3);
			expect(p.firstChild).toBe(result);
			expect(p.childNodes.length).toBe(1);
			expect(hydrate_node).toBe(result);
		});

		it('returns an existing text child when is_text is true', () => {
			const p = document.createElement('p');
			const text = document.createTextNode('hello');
			p.appendChild(text);

			set_hydrating(true);
			set_hydrate_node(p);

			const result = child(/** @type {any} */ (null), true);

			expect(result).toBe(text);
			expect(hydrate_node).toBe(text);
			expect(p.childNodes.length).toBe(1);
			expect(text.nodeValue).toBe('hello');
		});

		it('inserts an empty text node before a non-text first child when is_text is true', () => {
			const div = document.createElement('div');
			const span = document.createElement('span');
			div.appendChild(span);

			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(/** @type {any} */ (null), true);

			expect(result.nodeType).toBe(3);
			expect(result.nodeValue).toBe('');
			expect(div.firstChild).toBe(result);
			expect(result.nextSibling).toBe(span);
			expect(div.childNodes.length).toBe(2);
			expect(hydrate_node).toBe(result);
		});

		it('returns a non-text first child unchanged when is_text is false', () => {
			const div = document.createElement('div');
			const comment = document.createComment('x');
			div.appendChild(comment);

			set_hydrating(true);
			set_hydrate_node(div);

			const result = child(/** @type {any} */ (null), false);

			expect(result).toBe(comment);
			expect(hydrate_node).toBe(comment);
			expect(div.childNodes.length).toBe(1);
		});
	});
});
