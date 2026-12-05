/** The sections in the sidebar, in order, with the roadmap phase that builds each one. */
export const NAV = [
  { id: 'today', path: '/', phase: 4 },
  { id: 'strategy', path: '/strategy', phase: 1 },
  { id: 'cycles', path: '/cycles', phase: 2 },
  { id: 'calendar', path: '/calendar', phase: 3 },
  { id: 'approvals', path: '/approvals', phase: 3 },
  { id: 'brand', path: '/brand', phase: 1 },
  { id: 'analytics', path: '/analytics', phase: 6 },
] as const;

export type NavItem = (typeof NAV)[number];
export type NavId = NavItem['id'];

export function navItemFor(pathname: string): NavItem | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return NAV.find((item) => item.path === path);
}
