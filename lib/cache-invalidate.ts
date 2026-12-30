import { revalidateTag } from "next/cache";
import { PUBLIC_TAGS, type PublicTag } from "./public-data";

export { PUBLIC_TAGS };
export type { PublicTag };

/**
 * Invalidate cached public content after a write so CMS/admin edits
 * appear on the public site immediately, while normal navigation
 * stays cache-fast. Safe to call outside a request (no-op on error).
 */
export function invalidatePublic(...tags: PublicTag[]): void {
  for (const tag of tags) {
    try {
      revalidateTag(tag);
    } catch {
      // Outside a Next request context (tests/scripts): nothing cached.
    }
  }
}
