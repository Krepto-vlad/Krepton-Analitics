import {
  JWT_SECRET_PLACEHOLDER,
  PORTFOLIO_SECRET_PLACEHOLDER,
  PRODUCTION_JWT_SECRET_ERROR,
  PRODUCTION_PORTFOLIO_SECRET_ERROR,
} from '../../../constants.js';
import { assertProductionSecrets } from '../../../config/env.js';

describe('assertProductionSecrets', () => {
  it('allows placeholder secrets outside production', () => {
    expect(() =>
      assertProductionSecrets('test', JWT_SECRET_PLACEHOLDER, PORTFOLIO_SECRET_PLACEHOLDER)
    ).not.toThrow();
  });

  it('allows distinct production secrets', () => {
    expect(() =>
      assertProductionSecrets(
        'production',
        'jwt-from-the-environment',
        'portfolio-from-the-environment'
      )
    ).not.toThrow();
  });

  it('refuses the JWT placeholder in production', () => {
    expect(() =>
      assertProductionSecrets(
        'production',
        JWT_SECRET_PLACEHOLDER,
        'portfolio-from-the-environment'
      )
    ).toThrow(PRODUCTION_JWT_SECRET_ERROR);
  });

  it('refuses a blank portfolio secret in production', () => {
    expect(() => assertProductionSecrets('production', 'jwt-from-the-environment', '   ')).toThrow(
      PRODUCTION_PORTFOLIO_SECRET_ERROR
    );
  });
});
