/**
 * Share and price checks must not fire for a type outside BUY, SELL, and SPLIT.
 * Postgres reports only one violated check. An unknown type has to fail
 * transactions_type_allowed_check, which is what the schema test asserts.
 *
 * Bounds stay aligned with MAX_SHARES and MAX_PRICE in backend/src/constants.ts.
 *
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.dropConstraint('transactions', 'transactions_shares_check');
  pgm.addConstraint('transactions', 'transactions_shares_check', {
    check: `(
      transaction_type NOT IN ('BUY', 'SELL', 'SPLIT')
    ) OR (
      transaction_type IN ('BUY', 'SELL') AND shares > 0 AND shares <= 999999999
    ) OR (
      transaction_type = 'SPLIT' AND shares <> 0 AND shares >= -999999999 AND shares <= 999999999
    )`,
  });

  pgm.dropConstraint('transactions', 'transactions_price_check');
  pgm.addConstraint('transactions', 'transactions_price_check', {
    check: `(
      transaction_type NOT IN ('BUY', 'SELL', 'SPLIT')
    ) OR (
      transaction_type IN ('BUY', 'SELL') AND price_per_share > 0 AND price_per_share <= 999999999
    ) OR (
      transaction_type = 'SPLIT' AND price_per_share >= 0 AND price_per_share <= 999999999
    )`,
  });
};

/**
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.down = (pgm) => {
  pgm.dropConstraint('transactions', 'transactions_shares_check');
  pgm.addConstraint('transactions', 'transactions_shares_check', {
    check: `(
      transaction_type IN ('BUY', 'SELL') AND shares > 0 AND shares <= 999999999
    ) OR (
      transaction_type = 'SPLIT' AND shares <> 0 AND shares >= -999999999 AND shares <= 999999999
    )`,
  });

  pgm.dropConstraint('transactions', 'transactions_price_check');
  pgm.addConstraint('transactions', 'transactions_price_check', {
    check: `(
      transaction_type IN ('BUY', 'SELL') AND price_per_share > 0 AND price_per_share <= 999999999
    ) OR (
      transaction_type = 'SPLIT' AND price_per_share >= 0 AND price_per_share <= 999999999
    )`,
  });
};
