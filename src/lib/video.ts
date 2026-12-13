export interface ParsedVideo {
  kind: 'youtube' | 'direct' | 'external';
  embedUrl: string;
  originalUrl: string;
}

export function parseVideoUrl(rawUrl: string): ParsedVideo {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { kind: 'external', embedUrl: '', originalUrl: '' };
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${v}`,
          originalUrl: trimmed,
        };
      }
      if (url.pathname.startsWith('/embed/')) {
        return { kind: 'youtube', embedUrl: trimmed, originalUrl: trimmed };
      }
      if (url.pathname.startsWith('/shorts/')) {
        const id = url.pathname.split('/')[2];
        if (id) {
          return {
            kind: 'youtube',
            embedUrl: `https://www.youtube.com/embed/${id}`,
            originalUrl: trimmed,
          };
        }
      }
    }

    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      if (id) {
        return {
          kind: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${id}`,
          originalUrl: trimmed,
        };
      }
    }

    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url.pathname)) {
      return { kind: 'direct', embedUrl: trimmed, originalUrl: trimmed };
    }
  } catch {
    return { kind: 'external', embedUrl: trimmed, originalUrl: trimmed };
  }

  return { kind: 'external', embedUrl: trimmed, originalUrl: trimmed };
}
