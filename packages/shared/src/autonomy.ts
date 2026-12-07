// Autonomy (P0-22, PRD section 5): what Amplify may do alone, per kind of outgoing action.
// Shared so the web app can name the features and the integrations can demand a permit.

/** Every kind of outgoing action: anything that publishes, sends or spends. */
export const AUTONOMY_FEATURES = [
  'social_posts',
  'emails',
  'whatsapp',
  'comment_replies',
  'ads',
] as const;

export type AutonomyFeatureName = (typeof AUTONOMY_FEATURES)[number];

/**
 * 1, suggest: draft and recommend, nothing goes out. 2, act with approval: go out after an
 * explicit yes per item. 3, act within rules: arrives with ads in P2.
 */
export type AutonomyLevel = 1 | 2 | 3;

/** The levels an organisation can choose today. */
export const AVAILABLE_LEVELS = [1, 2] as const satisfies readonly AutonomyLevel[];

declare const permitBrand: unique symbol;

/**
 * Proof that the `autonomy` module allowed one outgoing action, just now. Only that module issues
 * them (a repository test checks), and every adapter that publishes, sends or spends takes one,
 * so no outgoing action can skip the check.
 */
export interface OutgoingPermit {
  readonly [permitBrand]: true;
  readonly orgId: string;
  readonly feature: AutonomyFeatureName;
  readonly target: { readonly type: string; readonly id: string };
  /** Who said yes to this item; empty only when level 3 rules allowed it. */
  readonly approvedBy: string | null;
  readonly issuedAt: Date;
}
