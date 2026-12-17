/** Vercel caps request and response bodies at 4.5 MB, so books travel in pieces. */
export const CHUNK_BYTES = 3 * 1024 * 1024;
export const MAX_BOOK_BYTES = 60 * 1024 * 1024;
/** A PDF or MOBI shrinks when it's converted, so the file itself may be larger. */
export const MAX_SOURCE_BYTES = 150 * 1024 * 1024;
