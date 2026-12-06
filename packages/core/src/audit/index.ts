// audit: the append-only log of security-relevant actions (docs/ARCHITECTURE.md section 3).
// Every module may write to it. The table and its append-only trigger are in packages/db.
export { AUDIT_ACTIONS, listAuditEvents, recordAudit, recordSignIn } from './log.js';
export type { AuditAction, AuditEntry, AuditEventView } from './log.js';
