type EventTargetNodeLike = Partial<HTMLElement> & {
  getAttribute?: (qualifiedName: string) => string | null;
  parentElement?: HTMLElement | null;
};

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target) {
    return false;
  }

  const el = target as EventTargetNodeLike;
  if (typeof el.tagName === 'string') {
    const tag = el.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return true;
    }
  }

  if (typeof el.isContentEditable === 'boolean') {
    return el.isContentEditable;
  }

  let cur: EventTargetNodeLike | null =
    typeof el.getAttribute === 'function' || typeof el.contentEditable === 'string'
      ? el
      : (el.parentElement ?? null);

  while (cur) {
    const attr = typeof cur.getAttribute === 'function' ? cur.getAttribute('contenteditable') : null;
    const raw = attr !== null ? attr : typeof cur.contentEditable === 'string' ? cur.contentEditable : null;
    if (raw !== null) {
      const value = raw.toLowerCase();
      if (value === 'false') {
        return false;
      }
      if (value === '' || value === 'true' || value === 'plaintext-only') {
        return true;
      }
    }
    cur = cur.parentElement ?? null;
  }

  return false;
}
