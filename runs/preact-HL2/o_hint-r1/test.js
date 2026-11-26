import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initialStyle = {}) {
	const style = {
		cssText: '',
		setProperty: vi.fn(),
		...initialStyle
	};
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	describe('regular style properties', () => {
		it('assigns a value directly to style[key]', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { color: 'red' }, undefined);
			expect(dom.style.color).toBe('red');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('assigns multiple properties', () => {
			const dom = makeDom();
			setProperty(
				dom,
				'style',
				{ color: 'red', display: 'block' },
				undefined
			);
			expect(dom.style.color).toBe('red');
			expect(dom.style.display).toBe('block');
		});

		it('sets an empty string when the new value is null', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: null }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('sets an empty string when the new value is undefined', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: undefined }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('does not treat an empty string value as null (assigns it as is)', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: '' }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('clears properties that were removed from the old style object', () => {
			const dom = makeDom({ color: 'red', display: 'block' });
			setProperty(
				dom,
				'style',
				{ display: 'block' },
				{ color: 'red', display: 'block' }
			);
			expect(dom.style.color).toBe('');
			expect(dom.style.display).toBe('block');
		});

		it('clears all old properties when the new value is null', () => {
			const dom = makeDom({ color: 'red', display: 'block' });
			setProperty(
				dom,
				'style',
				null,
				{ color: 'red', display: 'block' }
			);
			expect(dom.style.color).toBe('');
			expect(dom.style.display).toBe('');
		});

		it('does not re-assign unchanged values', () => {
			const assigned = [];
			const backing = {};
			const style = new Proxy(
				{ setProperty: vi.fn(), cssText: '' },
				{
					set(target, key, val) {
						assigned.push([key, val]);
						backing[key] = val;
						target[key] = val;
						return true;
					}
				}
			);
			const dom = { style };
			setProperty(
				dom,
				'style',
				{ color: 'red', display: 'inline' },
				{ color: 'red', display: 'block' }
			);
			expect(assigned).toEqual([['display', 'inline']]);
		});

		it('updates a changed value', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: 'blue' }, { color: 'red' });
			expect(dom.style.color).toBe('blue');
		});
	});

	describe('custom properties (keys starting with "-")', () => {
		it('uses style.setProperty for CSS variables', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--main-color': 'red' }, undefined);
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'red');
			expect(dom.style['--main-color']).toBeUndefined();
		});

		it('passes an empty string to setProperty when value is null', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--main-color': null }, undefined);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', '');
		});

		it('passes an empty string to setProperty when value is undefined', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': undefined }, undefined);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('clears removed custom properties via setProperty with empty string', () => {
			const dom = makeDom();
			setProperty(dom, 'style', {}, { '--gone': 'red' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
		});

		it('handles a mix of regular and custom properties', () => {
			const dom = makeDom();
			setProperty(
				dom,
				'style',
				{ color: 'red', '--size': '10px' },
				undefined
			);
			expect(dom.style.color).toBe('red');
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--size', '10px');
		});

		it('does not call setProperty for unchanged custom properties', () => {
			const dom = makeDom();
			setProperty(
				dom,
				'style',
				{ '--a': '1' },
				{ '--a': '1' }
			);
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});
	});

	describe('string styles', () => {
		it('sets cssText when value is a string and bypasses setStyle', () => {
			const dom = makeDom();
			setProperty(dom, 'style', 'color: red;', undefined);
			expect(dom.style.cssText).toBe('color: red;');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('resets cssText when switching from a string to an object', () => {
			const dom = makeDom();
			dom.style.cssText = 'color: red;';
			setProperty(dom, 'style', { top: '1px' }, 'color: red;');
			expect(dom.style.cssText).toBe('');
			expect(dom.style.top).toBe('1px');
		});
	});
});
