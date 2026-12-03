import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom() {
	return {
		style: {
			setProperty: vi.fn()
		}
	};
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns regular style properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('sets regular property to empty string when value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('sets regular property to empty string when value is undefined', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears regular properties that were removed from the style object', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.display = 'block';
		setProperty(dom, 'style', { display: 'block' }, { color: 'red', display: 'block' });
		expect(dom.style.color).toBe('');
		expect(dom.style.display).toBe('block');
	});

	it('uses style.setProperty for custom properties (keys starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('passes empty string to setProperty for custom property with null value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('passes empty string to setProperty for custom property with undefined value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears removed custom properties via setProperty with empty string', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': 'yes' });
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
	});

	it('handles vendor-prefixed custom-style keys starting with "-" using setProperty', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-foo': 'bar' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('-webkit-foo', 'bar');
	});

	it('does not touch properties whose values did not change', () => {
		const dom = makeDom();
		dom.style.color = 'green';
		setProperty(dom, 'style', { color: 'red', '--a': '1' }, { color: 'red', '--a': '1' });
		expect(dom.style.color).toBe('green');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('handles a mix of regular and custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', '--v': '2' }, { color: 'blue', '--v': '1' });
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '2');
	});

	it('does not use setStyle when the style value is a string (uses cssText)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', undefined);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText then applies object styles when old value was a string', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', '--k': 'v' }, 'color: blue;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--k', 'v');
	});
});
