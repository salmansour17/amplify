import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Brand, Me, Role } from '../api/queries.ts';
import { useBrands, useMe } from '../api/queries.ts';

/**
 * Where the signed-in person is working (P1-01): which organisation and which of its brands. An
 * agency user moves between client brands; the choice is remembered on this device.
 */
export interface WorkspaceState {
  status: 'loading' | 'ready' | 'no-organization' | 'error';
  me: Me | undefined;
  organization: { id: string; name: string; role: Role } | undefined;
  /** Active brands, by name. */
  brands: Brand[];
  /** Every brand, archived ones last, for the brands page. */
  allBrands: Brand[];
  brand: Brand | undefined;
  selectOrganization: (id: string) => void;
  selectBrand: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

const ORG_KEY = 'amplify.organization';
const brandKey = (orgId: string) => `amplify.brand.${orgId}`;

function remembered(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing can refuse storage; the choice then lasts until the page reloads.
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const me = useMe();
  const [orgChoice, setOrgChoice] = useState(() => remembered(ORG_KEY));
  const organizations = me.data?.organizations ?? [];
  const organization =
    organizations.find((org) => org.id === orgChoice) ?? organizations[0] ?? undefined;

  const brandsQuery = useBrands(organization?.id);
  const allBrands = useMemo(() => brandsQuery.data ?? [], [brandsQuery.data]);
  const brands = useMemo(() => allBrands.filter((brand) => !brand.archived), [allBrands]);
  const [brandChoices, setBrandChoices] = useState<Record<string, string | null>>({});
  const brandChoice = organization
    ? (brandChoices[organization.id] ?? remembered(brandKey(organization.id)))
    : null;
  const brand = brands.find((item) => item.id === brandChoice) ?? brands[0];

  const selectOrganization = useCallback((id: string) => {
    remember(ORG_KEY, id);
    setOrgChoice(id);
  }, []);

  const orgId = organization?.id;
  const selectBrand = useCallback(
    (id: string) => {
      if (!orgId) return;
      remember(brandKey(orgId), id);
      setBrandChoices((choices) => ({ ...choices, [orgId]: id }));
    },
    [orgId],
  );

  let status: WorkspaceState['status'] = 'ready';
  if (me.isError || brandsQuery.isError) status = 'error';
  else if (me.isPending || (organization && brandsQuery.isPending)) status = 'loading';
  else if (!organization) status = 'no-organization';

  const value = useMemo<WorkspaceState>(
    () => ({
      status,
      me: me.data,
      organization,
      brands,
      allBrands,
      brand,
      selectOrganization,
      selectBrand,
    }),
    [status, me.data, organization, brands, allBrands, brand, selectOrganization, selectBrand],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const state = useContext(WorkspaceContext);
  if (!state) throw new Error('useWorkspace needs a WorkspaceProvider');
  return state;
}
