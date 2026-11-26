import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement, Component } from 'preact';
import { render } from '../compat/src/render.js';

describe('compat render', () => {
	let parent;

	beforeEach(() => {
		parent = document.createElement('div');
	});

	it('renders the vnode into the parent', () => {
		render(createElement('span', null, 'hello'), parent);
		expect(parent.innerHTML).toBe('<span>hello</span>');
	});

	it('removes existing DOM content on the first render', () => {
		parent.innerHTML = '<p>old</p><i>stuff</i>';
		render(createElement('span', null, 'new'), parent);
		expect(parent.innerHTML).toBe('<span>new</span>');
	});

	it('does not clear the parent on subsequent renders', () => {
		render(createElement('span', null, 'one'), parent);
		const extra = document.createElement('b');
		parent.appendChild(extra);

		render(createElement('span', null, 'two'), parent);

		expect(parent.contains(extra)).toBe(true);
		expect(parent.firstChild.textContent).toBe('two');
	});

	it('calls the callback after rendering, exactly once', () => {
		const seen = [];
		const callback = vi.fn(() => {
			seen.push(parent.innerHTML);
		});

		render(createElement('span', null, 'cb'), parent, callback);

		expect(callback).toHaveBeenCalledTimes(1);
		expect(seen[0]).toBe('<span>cb</span>');
	});

	it('does not throw when no callback is provided', () => {
		expect(() => render(createElement('span'), parent)).not.toThrow();
	});

	it('ignores a non-function callback', () => {
		expect(() =>
			render(createElement('span'), parent, 'not a function')
		).not.toThrow();
		expect(parent.innerHTML).toBe('<span></span>');
	});

	it('returns the component instance for a class component vnode', () => {
		class Foo extends Component {
			render() {
				return createElement('div', null, 'foo');
			}
		}
		const vnode = createElement(Foo);
		const result = render(vnode, parent);

		expect(result).toBeInstanceOf(Foo);
		expect(result).toBe(vnode._component);
		expect(parent.innerHTML).toBe('<div>foo</div>');
	});

	it('returns null for a falsy vnode', () => {
		expect(render(null, parent)).toBeNull();
		expect(render(undefined, document.createElement('div'))).toBeNull();
	});

	it('returns a null-ish value for a DOM element vnode', () => {
		const result = render(createElement('div'), parent);
		expect(result == null).toBe(true);
	});

	it('still clears the parent and invokes the callback when vnode is null', () => {
		parent.innerHTML = '<p>old</p>';
		const callback = vi.fn();
		const result = render(null, parent, callback);

		expect(parent.innerHTML).toBe('');
		expect(callback).toHaveBeenCalledTimes(1);
		expect(result).toBeNull();
	});
});
