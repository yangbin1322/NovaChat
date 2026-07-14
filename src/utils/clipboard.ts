// Clipboard helper that works in non-secure contexts (plain http + IP).
//
// `navigator.clipboard` is only defined in a secure context (HTTPS or
// localhost). Over plain http it is `undefined`, so calling
// navigator.clipboard.writeText throws. We fall back to the legacy
// document.execCommand('copy') via a hidden <textarea> in that case.

export async function copyText(text: string): Promise<boolean> {
  // Preferred: async Clipboard API (secure contexts).
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy path
    }
  }

  // Legacy fallback for http / older browsers.
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
