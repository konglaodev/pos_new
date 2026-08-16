/**
 * Shop codes are used in URLs and reports, so they stay strictly validated:
 * uppercase letters, digits and dashes only.
 */
export const SHOP_CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,19}$/;
