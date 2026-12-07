import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider.tsx';
import { apiRequest } from './client.ts';

export type Role = 'reviewer' | 'editor' | 'admin' | 'owner';

export interface Me {
  id: string;
  email: string;
  name: string | null;
  locale: 'ar' | 'en';
  organizations: { id: string; name: string; role: Role }[];
}

export interface Brand {
  id: string;
  name: string;
  locale: 'ar' | 'en';
  website: string | null;
  archived: boolean;
}

const ROLES: readonly Role[] = ['reviewer', 'editor', 'admin', 'owner'];

/** True when `role` gives at least the access of `minimum`, as the API checks it. */
export function roleAtLeast(role: Role | undefined, minimum: Role): boolean {
  return role !== undefined && ROLES.indexOf(role) >= ROLES.indexOf(minimum);
}

export const queryKeys = {
  me: ['me'] as const,
  brands: (orgId: string) => ['orgs', orgId, 'brands'] as const,
};

/** Calls the API as the signed-in person; the hooks below are built on it. */
function useApi() {
  const { session } = useAuth();
  return <T>(path: string, options?: { method?: string; body?: unknown }) => {
    if (!session) return Promise.reject(new Error('Not signed in'));
    return apiRequest<T>(session, path, options);
  };
}

/** The signed-in person and the organisations they belong to. */
export function useMe() {
  const api = useApi();
  const { session } = useAuth();
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => api<Me>('/me'),
    enabled: session !== null,
  });
}

/** An organisation's brands, archived ones included; the screens filter. */
export function useBrands(orgId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.brands(orgId ?? ''),
    queryFn: () => api<Brand[]>(`/orgs/${orgId ?? ''}/brands?archived=true`),
    enabled: orgId !== undefined,
  });
}

export function useCreateOrganization() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; kind: 'business' | 'agency'; locale: 'ar' | 'en' }) =>
      api<{ id: string }>('/orgs', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.me }),
  });
}

/** Adds, changes, archives or restores a brand, then refreshes the organisation's list. */
export function useBrandMutations(orgId: string) {
  const api = useApi();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.brands(orgId) });
  const base = `/orgs/${orgId}/brands`;
  return {
    create: useMutation({
      mutationFn: (input: { name: string; website?: string }) =>
        api<Brand>(base, { method: 'POST', body: input }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...input }: { id: string; name?: string; website?: string }) =>
        api<Brand>(`${base}/${id}`, { method: 'PATCH', body: input }),
      onSuccess: refresh,
    }),
    archive: useMutation({
      mutationFn: (id: string) => api<Brand>(`${base}/${id}/archive`, { method: 'POST' }),
      onSuccess: refresh,
    }),
    restore: useMutation({
      mutationFn: (id: string) => api<Brand>(`${base}/${id}/restore`, { method: 'POST' }),
      onSuccess: refresh,
    }),
  };
}
