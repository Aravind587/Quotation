import {
  getWoodworkItemDescription,
  MANUAL_WORKS_PRODUCT_OPTIONS,
  MODULAR_PRODUCT_OPTIONS,
  RATE_CARD,
  WOODWORK_PRODUCT_DESCRIPTIONS,
  WOODWORK_PRODUCT_SUGGESTIONS,
} from './rateCard';

describe('getWoodworkItemDescription', () => {
  it('uses a user-entered description or remark before the product default', () => {
    const item = { product: 'Base Unit', finish: 'Laminate' };

    expect(getWoodworkItemDescription({ ...item, description: 'Custom cabinet spec' }))
      .toBe('Custom cabinet spec');
    expect(getWoodworkItemDescription({ ...item, remarks: 'Keep existing wall opening' }))
      .toBe('Keep existing wall opening');
  });

  it('provides a matching description for every built-in product', () => {
    const builtInProducts = [
      ...MODULAR_PRODUCT_OPTIONS,
      ...MANUAL_WORKS_PRODUCT_OPTIONS,
      ...WOODWORK_PRODUCT_SUGGESTIONS,
      ...RATE_CARD.map(item => item.product),
    ];

    expect(builtInProducts.every(product =>
      Boolean(WOODWORK_PRODUCT_DESCRIPTIONS[product.trim().toLowerCase()])
    )).toBeTrue();
    expect(getWoodworkItemDescription({ product: 'Base Unit', finish: 'Laminate' }))
      .toBe('Floor-standing cabinet with internal storage and front shutters or drawers.');
  });

  it('includes the finish in descriptions for custom products', () => {
    expect(getWoodworkItemDescription({ product: 'Custom cabinet', finish: 'Veneer' }))
      .toBe('Custom cabinet made to the specified dimensions with a Veneer finish.');
  });
});
