// Where each side of a comparison lives.
// The draft URL is always passed in, because preview links expire after an hour.
export const PIMG_URL = process.env.PIMG_URL || 'https://pimg.app/';
export const IMGLARGER_URL = process.env.IMGLARGER_URL || 'https://imglarger.com/cn/features/crop-image';
export const DRAFT_URL = process.env.DRAFT_URL || '';

export function draftUrl() {
  if (!DRAFT_URL) throw new Error('DRAFT_URL is not set. Run: DRAFT_URL="<preview link>/combine-images" npm run check');
  return DRAFT_URL;
}
