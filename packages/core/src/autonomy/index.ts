// autonomy: what Amplify may do alone (docs/ARCHITECTURE.md section 3, P0-22). Every action that
// publishes, sends or spends asks it first and carries the permit it issues. Uses identity only
// through the membership of the approver, and writes to audit like every module.
export {
  SetLevelInput,
  decide,
  getAutonomy,
  pause,
  requirePermit,
  resume,
  setLevel,
} from './autonomy.js';
export type { AutonomyView, Decision, OutgoingAction, RefusalReason } from './autonomy.js';
