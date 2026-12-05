import { Select } from '@amplify/ui';
import { useTranslation } from 'react-i18next';
import { BRANDS } from './brands.ts';
import type { BrandId } from './brands.ts';

interface BrandSwitcherProps {
  value: BrandId;
  onChange: (brand: BrandId) => void;
}

export function BrandSwitcher({ value, onChange }: BrandSwitcherProps) {
  const { t } = useTranslation();
  return (
    <Select
      label={t('shell.brand')}
      hideLabel
      value={value}
      onValueChange={(next) => {
        const brand = BRANDS.find((item) => item.id === next);
        if (brand) onChange(brand.id);
      }}
      options={BRANDS.map((brand) => ({
        value: brand.id,
        label: 'name' in brand ? brand.name : t(brand.nameKey),
      }))}
    />
  );
}

export function brandName(id: BrandId, t: (key: string) => string): string {
  const brand = BRANDS.find((item) => item.id === id) ?? BRANDS[0];
  return 'name' in brand ? brand.name : t(brand.nameKey);
}
