/**
 * routeUtils.ts
 * Centralized route identification for navigation and swipe-back behaviors.
 */

const TOP_LEVEL_ROUTES = [
  "/",
  "/transactions",
  "/people",
  "/analytics",
  "/settings",
];

/**
 * Returns true if the given pathname is one of the top-level main navigation pages.
 */
export function isTopLevelRoute(pathname: string): boolean {
  // Exact match for root routes
  return TOP_LEVEL_ROUTES.includes(pathname);
}
