/**
 * Extracts the numeric Goodreads user ID from whatever the person pastes:
 *   156549304
 *   156549304-gerard-asbert
 *   https://www.goodreads.com/user/show/156549304-gerard-asbert
 *   https://www.goodreads.com/review/list/156549304?shelf=read
 * Returns null if no ID can be found (e.g. a plain username, which Goodreads
 * doesn't let us resolve without signing in).
 */
export function parseUserInput(input: string): string | null {
  const s = input.trim();
  const fromUrl = s.match(/goodreads\.com\/(?:[a-z]{2}\/)?(?:user\/show|review\/list|user_challenges|user\/year_in_books\/\d{4})\/(\d+)/i);
  if (fromUrl) return fromUrl[1];
  const bare = s.match(/^(\d{2,})(?:-[\w-]*)?$/);
  if (bare) return bare[1];
  return null;
}
