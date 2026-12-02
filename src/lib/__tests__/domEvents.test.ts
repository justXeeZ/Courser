import { describe, expect, it } from 'vitest';
import { isTypingTarget } from '@/lib/domEvents';

describe('isTypingTarget', () => {
  it('returns true for INPUT, TEXTAREA, SELECT, and contentEditable elements', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true);
    expect(isTypingTarget(document.createElement('select'))).toBe(true);

    const ceTrue = document.createElement('div');
    ceTrue.contentEditable = 'true';
    expect(isTypingTarget(ceTrue)).toBe(true);

    const cePlaintext = document.createElement('div');
    cePlaintext.contentEditable = 'plaintext-only';
    expect(isTypingTarget(cePlaintext)).toBe(true);

    const customTarget = { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget;
    expect(isTypingTarget(customTarget)).toBe(true);
  });

  it('returns false for null, window, document, non-typing elements, and contentEditable="false"', () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget(window)).toBe(false);
    expect(isTypingTarget(document)).toBe(false);
    expect(isTypingTarget(document.createElement('div'))).toBe(false);
    expect(isTypingTarget(document.createElement('button'))).toBe(false);
    expect(isTypingTarget(document.createElement('a'))).toBe(false);
    expect(isTypingTarget(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))).toBe(
      false
    );

    const ceFalse = document.createElement('div');
    ceFalse.contentEditable = 'false';
    expect(isTypingTarget(ceFalse)).toBe(false);
  });

  it('handles nested elements, SVG descendants, Text nodes, and attribute-set contenteditable', () => {
    const host = document.createElement('div');
    host.contentEditable = 'true';
    const span = document.createElement('span');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const textNode = document.createTextNode('hello');
    span.appendChild(textNode);
    host.appendChild(span);
    host.appendChild(svg);
    document.body.appendChild(host);

    try {
      expect(isTypingTarget(span)).toBe(true);
      expect(isTypingTarget(svg)).toBe(true);
      expect(isTypingTarget(textNode)).toBe(true);
    } finally {
      host.remove();
    }

    const attrTrue = document.createElement('div');
    attrTrue.setAttribute('contenteditable', 'true');
    expect(isTypingTarget(attrTrue)).toBe(true);

    const attrPlaintext = document.createElement('div');
    attrPlaintext.setAttribute('contenteditable', 'plaintext-only');
    expect(isTypingTarget(attrPlaintext)).toBe(true);

    const attrEmpty = document.createElement('div');
    attrEmpty.setAttribute('contenteditable', '');
    expect(isTypingTarget(attrEmpty)).toBe(true);
  });

  it('respects nearest contentEditable="false" while keeping INPUT/TEXTAREA/SELECT as typing targets', () => {
    const outer = document.createElement('div');
    outer.setAttribute('contenteditable', 'true');
    const middleFalse = document.createElement('span');
    middleFalse.setAttribute('contenteditable', 'false');
    const innerChild = document.createElement('strong');
    middleFalse.appendChild(innerChild);
    outer.appendChild(middleFalse);
    document.body.appendChild(outer);

    try {
      expect(isTypingTarget(middleFalse)).toBe(false);
      expect(isTypingTarget(innerChild)).toBe(false);
    } finally {
      outer.remove();
    }

    const nonEditableContainer = document.createElement('div');
    nonEditableContainer.setAttribute('contenteditable', 'false');
    const input = document.createElement('input');
    nonEditableContainer.appendChild(input);
    document.body.appendChild(nonEditableContainer);

    try {
      expect(isTypingTarget(input)).toBe(true);
    } finally {
      nonEditableContainer.remove();
    }
  });
});
