import type {
  AudienceLanguage,
  CriticReview,
  CycleSource,
  CycleState,
  DraftFinding,
  Format,
  Idea,
  BrandKit,
  Dialect,
  PlanFinding,
  PlanSource,
  PlanStatus,
  Platform,
  Register,
  StrategyPlan,
} from '@amplify/shared';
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

export type FactStatus = 'verified' | 'unverified' | 'expired' | 'retired';

export interface Fact {
  id: string;
  brandId: string;
  claim: string;
  value: string;
  unit: string | null;
  source: 'team' | 'website' | 'document' | 'research';
  sourceDetail: string | null;
  verifiedAt: string | null;
  expiresAt: string | null;
  status: FactStatus;
}

export interface FactQuestion {
  reason: 'expired' | 'unverified';
  fact: Fact;
}

export const queryKeys = {
  me: ['me'] as const,
  brands: (orgId: string) => ['orgs', orgId, 'brands'] as const,
  facts: (orgId: string, brandId: string) => ['orgs', orgId, 'brands', brandId, 'facts'] as const,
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

/** A brand's facts and the questions they raise (P1-02). */
export function useFacts(orgId: string | undefined, brandId: string | undefined) {
  const api = useApi();
  const base = `/orgs/${orgId ?? ''}/brands/${brandId ?? ''}`;
  const enabled = orgId !== undefined && brandId !== undefined;
  const key = queryKeys.facts(orgId ?? '', brandId ?? '');
  return {
    facts: useQuery({
      queryKey: [...key, 'list'],
      queryFn: () => api<Fact[]>(`${base}/facts`),
      enabled,
    }),
    questions: useQuery({
      queryKey: [...key, 'questions'],
      queryFn: () => api<FactQuestion[]>(`${base}/questions`),
      enabled,
    }),
  };
}

export interface NewFact {
  claim: string;
  value: string;
  unit?: string;
  sourceDetail?: string;
  expiresInDays?: number | null;
}

/** Adds, corrects, confirms or retires a fact, then refreshes the facts and the questions. */
export function useFactMutations(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.facts(orgId, brandId) });
  const base = `/orgs/${orgId}/brands/${brandId}/facts`;
  return {
    add: useMutation({
      mutationFn: (input: NewFact) => api<Fact>(base, { method: 'POST', body: input }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...input }: { id: string; value: string }) =>
        api<Fact>(`${base}/${id}`, { method: 'PATCH', body: input }),
      onSuccess: refresh,
    }),
    confirm: useMutation({
      mutationFn: (id: string) => api<Fact>(`${base}/${id}/confirm`, { method: 'POST' }),
      onSuccess: refresh,
    }),
    retire: useMutation({
      mutationFn: (id: string) => api<Fact>(`${base}/${id}/retire`, { method: 'POST' }),
      onSuccess: refresh,
    }),
  };
}

export interface Audience {
  id: string;
  brandId: string;
  name: string;
  language: AudienceLanguage;
  dialect: Dialect;
  register: Register;
  platforms: Platform[];
  toneNotes: string | null;
  examplePosts: string[];
  archived: boolean;
}

export interface AudienceInput {
  name: string;
  language: AudienceLanguage;
  dialect: Dialect;
  register: Register;
  platforms: Platform[];
  toneNotes: string;
  examplePosts: string[];
}

const audiencesKey = (orgId: string, brandId: string) =>
  ['orgs', orgId, 'brands', brandId, 'audiences'] as const;

/** A brand's audiences, archived ones included; the screen splits them (P1-03). */
export function useAudiences(orgId: string | undefined, brandId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: audiencesKey(orgId ?? '', brandId ?? ''),
    queryFn: () =>
      api<Audience[]>(`/orgs/${orgId ?? ''}/brands/${brandId ?? ''}/audiences?archived=true`),
    enabled: orgId !== undefined && brandId !== undefined,
  });
}

/** Adds, changes, archives or restores an audience, then refreshes the list. */
export function useAudienceMutations(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: audiencesKey(orgId, brandId) });
  const base = `/orgs/${orgId}/brands/${brandId}/audiences`;
  return {
    create: useMutation({
      mutationFn: (input: AudienceInput) => api<Audience>(base, { method: 'POST', body: input }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...input }: AudienceInput & { id: string }) =>
        api<Audience>(`${base}/${id}`, { method: 'PATCH', body: input }),
      onSuccess: refresh,
    }),
    archive: useMutation({
      mutationFn: (id: string) => api<Audience>(`${base}/${id}/archive`, { method: 'POST' }),
      onSuccess: refresh,
    }),
    restore: useMutation({
      mutationFn: (id: string) => api<Audience>(`${base}/${id}/restore`, { method: 'POST' }),
      onSuccess: refresh,
    }),
  };
}

const kitKey = (orgId: string, brandId: string) =>
  ['orgs', orgId, 'brands', brandId, 'kit'] as const;

/** A brand's kit (P1-04) and the text every agent reads about the brand. */
export function useBrandKit(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const base = `/orgs/${orgId}/brands/${brandId}`;
  return {
    kit: useQuery({
      queryKey: [...kitKey(orgId, brandId), 'kit'],
      queryFn: () => api<BrandKit>(`${base}/kit`),
    }),
    save: useMutation({
      mutationFn: (kit: BrandKit) => api<BrandKit>(`${base}/kit`, { method: 'PUT', body: kit }),
      onSuccess: () => client.invalidateQueries({ queryKey: kitKey(orgId, brandId) }),
    }),
  };
}

export function useBrandContext(orgId: string, brandId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...kitKey(orgId, brandId), 'context'],
    queryFn: () => api<{ text: string }>(`/orgs/${orgId}/brands/${brandId}/context`),
  });
}

export type BrainSection =
  'basics' | 'facts' | 'audiences' | 'voice' | 'guardrails' | 'visual' | 'competitors';

export interface BrainReview {
  score: number;
  sections: {
    section: BrainSection;
    filled: boolean;
    status: 'empty' | 'unconfirmed' | 'confirmed' | 'changed';
    openQuestions?: number;
    confirmedAt: string | null;
  }[];
}

/** The brand brain review (P1-08): the score, each section's state, and confirming one. */
export function useBrainReview(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const key = ['orgs', orgId, 'brands', brandId, 'review'] as const;
  const base = `/orgs/${orgId}/brands/${brandId}/review`;
  return {
    review: useQuery({ queryKey: key, queryFn: () => api<BrainReview>(base) }),
    confirm: useMutation({
      mutationFn: (section: BrainSection) =>
        api<BrainReview>(`${base}/${section}/confirm`, { method: 'POST' }),
      onSuccess: (review) => {
        client.setQueryData(key, review);
      },
    }),
  };
}

// Monthly plans (P1-09, P1-10).

export interface PlanView {
  id: string;
  month: string;
  status: PlanStatus;
  source: PlanSource;
  plan: StrategyPlan;
  findings: PlanFinding[];
  approvedAt: string | null;
  updatedAt: string;
}

/** The plan for the month the strategy screen shows (the next one), and what can be done to it. */
export function usePlan(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const key = ['orgs', orgId, 'brands', brandId, 'plan'] as const;
  const base = `/orgs/${orgId}/brands/${brandId}/plans`;
  const query = useQuery({
    queryKey: key,
    queryFn: () => api<{ month: string; plan: PlanView | null }>(base),
  });
  const month = query.data?.month ?? '';
  const save = (plan: PlanView) => {
    client.setQueryData(key, { month: plan.month, plan });
  };
  return {
    query,
    write: useMutation({
      mutationFn: () => api<PlanView>(`${base}/${month}/write`, { method: 'POST' }),
      onSuccess: save,
    }),
    edit: useMutation({
      mutationFn: (plan: StrategyPlan) =>
        api<PlanView>(`${base}/${month}`, { method: 'PATCH', body: plan }),
      onSuccess: save,
    }),
    approve: useMutation({
      mutationFn: () => api<PlanView>(`${base}/${month}/approve`, { method: 'POST' }),
      onSuccess: save,
    }),
    reopen: useMutation({
      mutationFn: () => api<PlanView>(`${base}/${month}/reopen`, { method: 'POST' }),
      onSuccess: save,
    }),
  };
}

// Weekly cycles, the calendar and Today (demo scope).

export interface ContentPost {
  id: string;
  brandId: string;
  cycleId: string;
  platform: Platform;
  format: Format;
  caption: string;
  hashtags: string[];
  slides: string[];
  dataRequests: string[];
  findings: DraftFinding[];
  status: 'draft' | 'approved' | 'posted';
  scheduledFor: string | null;
  postedAt?: string | null;
  postUrl?: string | null;
}

export interface CycleSummary {
  id: string;
  weekStart: string;
  state: CycleState;
  source: CycleSource;
}

export interface CycleView extends CycleSummary {
  ideas: { id: string; position: number; idea: Idea; review: CriticReview; selected: boolean }[];
  content: ContentPost[];
}

const cyclesKey = (orgId: string, brandId: string) =>
  ['orgs', orgId, 'brands', brandId, 'cycles'] as const;

export function useCycles(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const base = `/orgs/${orgId}/brands/${brandId}/cycles`;
  return {
    list: useQuery({
      queryKey: cyclesKey(orgId, brandId),
      queryFn: () => api<CycleSummary[]>(base),
      enabled: Boolean(orgId && brandId),
    }),
    start: useMutation({
      mutationFn: () => api<CycleView>(base, { method: 'POST' }),
      onSuccess: (cycle) => {
        client.setQueryData([...cyclesKey(orgId, brandId), cycle.id], cycle);
        void client.invalidateQueries({ queryKey: cyclesKey(orgId, brandId), exact: true });
      },
    }),
  };
}

export function useCycle(orgId: string, brandId: string, cycleId: string) {
  const api = useApi();
  const client = useQueryClient();
  const key = [...cyclesKey(orgId, brandId), cycleId] as const;
  const base = `/orgs/${orgId}/brands/${brandId}/cycles/${cycleId}`;
  const save = (cycle: CycleView) => {
    client.setQueryData(key, cycle);
    void client.invalidateQueries({ queryKey: cyclesKey(orgId, brandId), exact: true });
    void client.invalidateQueries({ queryKey: ['orgs', orgId, 'today'] });
  };
  return {
    cycle: useQuery({
      queryKey: key,
      queryFn: () => api<CycleView>(base),
      enabled: Boolean(orgId && brandId),
    }),
    rewrite: useMutation({
      mutationFn: () => api<CycleView>(`${base}/ideas/rewrite`, { method: 'POST' }),
      onSuccess: save,
    }),
    approveIdeas: useMutation({
      mutationFn: (ideaIds: string[]) =>
        api<CycleView>(`${base}/ideas/approve`, { method: 'POST', body: { ideaIds } }),
      onSuccess: save,
    }),
    edit: useMutation({
      mutationFn: ({ id, caption }: { id: string; caption: string }) =>
        api<ContentPost>(`${base}/content/${id}`, { method: 'PATCH', body: { caption } }),
      onSuccess: (post) => {
        client.setQueryData<CycleView>(key, (cycle) =>
          cycle
            ? { ...cycle, content: cycle.content.map((p) => (p.id === post.id ? post : p)) }
            : cycle,
        );
      },
    }),
    approveDrafts: useMutation({
      mutationFn: () => api<CycleView>(`${base}/drafts/approve`, { method: 'POST' }),
      onSuccess: save,
    }),
  };
}

export function useCalendar(orgId: string, brandId: string, from: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['orgs', orgId, 'brands', brandId, 'calendar', from] as const,
    queryFn: () =>
      api<{ from: string; weeks: number; posts: ContentPost[] }>(
        `/orgs/${orgId}/brands/${brandId}/calendar${from ? `?from=${from}` : ''}`,
      ),
    enabled: Boolean(orgId && brandId),
  });
}

/** Assisted publishing (P3-04): marks an approved post as posted by hand. */
export function useMarkPosted(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (contentId: string) =>
      api<ContentPost>(`/orgs/${orgId}/brands/${brandId}/content/${contentId}/posted`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['orgs', orgId, 'brands', brandId, 'calendar'] });
      void client.invalidateQueries({ queryKey: ['orgs', orgId, 'today'] });
      void client.invalidateQueries({ queryKey: ['orgs', orgId, 'approvals'] });
    },
  });
}

export type Decision =
  | { kind: 'plan_to_write' | 'plan_to_approve'; brandId: string; brandName: string; month: string }
  | {
      kind: 'ideas_to_approve' | 'drafts_to_approve';
      brandId: string;
      brandName: string;
      cycleId: string;
      weekStart: string;
    };

export function useToday(orgId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['orgs', orgId, 'today'] as const,
    queryFn: () =>
      api<{ month: string; decisions: Decision[]; posts: (ContentPost & { brandName: string })[] }>(
        `/orgs/${orgId}/today`,
      ),
    enabled: Boolean(orgId),
  });
}

/** A decision in the approvals inbox, with how many items it holds and how many are flagged. */
export type WaitingApproval = Exclude<Decision, { kind: 'plan_to_write' }> & {
  items: number;
  flagged: number;
};

export function useApprovals(orgId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['orgs', orgId, 'approvals'] as const,
    queryFn: () =>
      api<{
        waiting: WaitingApproval[];
        toPost: (ContentPost & { brandName: string })[];
        posted: (ContentPost & { brandName: string })[];
      }>(`/orgs/${orgId}/approvals`),
    enabled: Boolean(orgId),
  });
}

export type ChatPage = 'today' | 'strategy' | 'cycles' | 'calendar' | 'approvals' | 'brand';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatReply {
  answer: string;
  links: ChatPage[];
  source: 'claude' | 'demo';
  findings: { rule: string; detail: string }[];
}

/** The co-founder chat (P4-02): one answer to the last question of the conversation. */
export function useChat(orgId: string, brandId: string) {
  const api = useApi();
  return useMutation({
    mutationFn: (messages: ChatTurn[]) =>
      api<ChatReply>(`/orgs/${orgId}/brands/${brandId}/chat`, {
        method: 'POST',
        body: { messages },
      }),
  });
}

/** A fact or audience Claude read on the brand's website (P1-06). Nothing is saved yet. */
export interface SiteFact {
  claim: string;
  value: string;
  unit: string | null;
  sourceUrl: string;
}
export interface SiteAudience {
  name: string;
  language: 'ar' | 'en';
  dialect: string;
  register: 'formal' | 'neutral' | 'casual';
  platforms: string[];
  toneNotes: string;
}
export interface SiteReading {
  url: string;
  facts: SiteFact[];
  audiences: SiteAudience[];
  voice: string;
  findings: { rule: string; path: string; detail: string }[];
}

/** Onboarding from a website (P1-06): read the site, then add what the person ticked. */
export function useOnboarding(orgId: string, brandId: string) {
  const api = useApi();
  const client = useQueryClient();
  const base = `/orgs/${orgId}/brands/${brandId}/onboarding`;
  return {
    read: useMutation({
      mutationFn: (url: string) =>
        api<SiteReading>(`${base}/read`, { method: 'POST', body: { url } }),
    }),
    accept: useMutation({
      mutationFn: (body: { facts: SiteFact[]; audiences: SiteAudience[] }) =>
        api<unknown>(`${base}/accept`, { method: 'POST', body }),
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: queryKeys.facts(orgId, brandId) });
        void client.invalidateQueries({ queryKey: audiencesKey(orgId, brandId) });
        void client.invalidateQueries({ queryKey: ['orgs', orgId, 'brands', brandId, 'review'] });
      },
    }),
  };
}
