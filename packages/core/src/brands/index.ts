// brands: the brand brain (docs/ARCHITECTURE.md section 3). Since P1-01, the brands themselves:
// create, rename, archive and restore; and the facts ledger since P1-02; audiences since P1-03. The voice
// guide follows in P1-04. Uses identity for the organisation, and writes to audit like every module.
export { CreateBrandInput, UpdateBrandInput } from './schemas.js';
export {
  archiveBrand,
  createBrand,
  getBrand,
  listBrands,
  restoreBrand,
  updateBrand,
} from './brands.js';
export type { BrandView } from './brands.js';
export {
  AddFactInput,
  DEFAULT_FACT_DAYS,
  UpdateFactInput,
  addFact,
  confirmFact,
  factQuestions,
  factStatus,
  getFact,
  listFacts,
  proposeFact,
  retireFact,
  updateFact,
  usableFacts,
} from './facts.js';
export type { FactQuestion, FactStatus, FactView } from './facts.js';
export {
  CreateAudienceInput,
  UpdateAudienceInput,
  archiveAudience,
  createAudience,
  getAudience,
  listAudiences,
  restoreAudience,
  updateAudience,
} from './audiences.js';
export type { AudienceView } from './audiences.js';
