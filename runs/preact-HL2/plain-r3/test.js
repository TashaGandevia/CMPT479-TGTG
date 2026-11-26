import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom() {
	return {
		style: {
			setProperty: vi.fn()
		}
	};
}

describe('setStyle (via setProperty)', () => {
	describe('custom properties (keys starting with "-")', () => {
		it('calls style.setProperty with the key and value', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--main-color': 'red' }, {});
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'red');
		});

		it('does not assign custom properties directly on the style object', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--main-color': 'red' }, {});
			expect(dom.style['--main-color']).toBeUndefined();
		});

		it('passes an empty string through unchanged', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': '' }, { '--x': 'red' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('passes the number 0 through (0 is not nullish)', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': 0 }, {});
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', 0);
		});

		it('converts null value to an empty string', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': null }, { '--x': 'red' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('converts undefined value to an empty string', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': undefined }, { '--x': 'red' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('clears a custom property removed from the new style object', () => {
			const dom = makeDom();
			setProperty(dom, 'style', {}, { '--x': 'red' });
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('clears a custom property when the new style value is null', () => {
			const dom = makeDom();
			setProperty(dom, 'style', null, { '--x': 'red' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('does not call setProperty when the value is unchanged', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': 'red' }, { '--x': 'red' });
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});
	});

	describe('regular properties', () => {
		it('assigns the value directly to the style object', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { color: 'red' }, {});
			expect(dom.style.color).toBe('red');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('assigns multiple properties', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { color: 'red', display: 'block' }, {});
			expect(dom.style.color).toBe('red');
			expect(dom.style.display).toBe('block');
		});

		it('sets an empty string when the value is null', () => {
			const dom = makeDom();
			dom.style.color = 'red';
			setProperty(dom, 'style', { color: null }, { color: 'red' });
			expect(dom.style.color).toBe('');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('sets an empty string when the value is undefined', () => {
			const dom = makeDom();
			dom.style.color = 'red';
			setProperty(dom, 'style', { color: undefined }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('clears a property removed from the new style object', () => {
			const dom = makeDom();
			dom.style.color = 'red';
			setProperty(dom, 'style', {}, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('keeps an empty string value as an empty string', () => {
			const dom = makeDom();
			dom.style.color = 'red';
			setProperty(dom, 'style', { color: '' }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('assigns hyphenated keys that do not start with "-" directly', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { 'background-color': 'blue' }, {});
			expect(dom.style['background-color']).toBe('blue');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('does not touch properties whose value is unchanged', () => {
			const dom = makeDom();
			dom.style.color = 'green';
			setProperty(dom, 'style', { color: 'red' }, { color: 'red' });
			// unchanged, so left as-is
			expect(dom.style.color).toBe('green');
		});

		it('updates a changed property', () => {
			const dom = makeDom();
			dom.style.color = 'red';
			setProperty(dom, 'style', { color: 'blue' }, { color: 'red' });
			expect(dom.style.color).toBe('blue');
		});
	});

	describe('mixed', () => {
		it('handles custom and regular properties together', () => {
			const dom = makeDom();
			setProperty(
				dom,
				'style',
				{ color: 'red', '--gap': '4px' },
				{ color: 'blue', '--old': '1px' }
			);
			expect(dom.style.color).toBe('red');
			expect(dom.style.setProperty).toHaveBeenCalledWith('--old', '');
			expect(dom.style.setProperty).toHaveBeenCalledWith('--gap', '4px');
		});

		it('uses cssText when the value is a string and does not call setStyle', () => {
			const dom = makeDom();
			setProperty(dom, 'style', 'color: red;', {});
			expect(dom.style.cssText).toBe('color: red;');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});
	});
});
