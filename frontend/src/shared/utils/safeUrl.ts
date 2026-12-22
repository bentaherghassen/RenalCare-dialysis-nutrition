export function sanitizeSafeHref(
  rawUrl: string | null | undefined,
  allowedProtocols: readonly string[] = ['https:', 'http:', 'mailto:', 'tel:'],
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (!allowedProtocols.includes(parsed.protocol)) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function sanitizeTelHref(rawPhone: string | null | undefined): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  const normalized = rawPhone.replace(/[^\d+]/g, '');
  if (normalized.replace(/\D/g, '').length < 3) return null;
  return `tel:${normalized}`;
}

export function sanitizeMailtoHref(rawEmail: string | null | undefined): string | null {
  if (!rawEmail || typeof rawEmail !== 'string') return null;
  const trimmed = rawEmail.trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(trimmed)) return null;
  return `mailto:${trimmed}`;
}

export function sanitizeSafeImageSrc(rawSrc: string | null | undefined): string | null {
  if (!rawSrc || typeof rawSrc !== 'string') return null;
  const trimmed = rawSrc.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('blob:')) return trimmed;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif|heic|heif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}
