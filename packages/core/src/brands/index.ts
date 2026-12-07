// brands: the brand brain (docs/ARCHITECTURE.md section 3). Since P1-01, the brands themselves:
// create, rename, archive and restore. Facts, audiences and the voice guide follow in P1-02 to
// P1-04. Uses identity for the organisation, and writes to audit like every module.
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
