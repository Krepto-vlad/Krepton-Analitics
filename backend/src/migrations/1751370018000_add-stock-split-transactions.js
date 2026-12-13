/**
 * Stock splits change the share count without a buy or a sell.
 * A reverse split removes shares (negative quantity) and has no cash price.
 *
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.up = (pgm) => {
  pgm.sql('ALTER TABLE transactions ALTER COLUMN transaction_type TYPE varchar(8)');

  pgm.dropConstraint('transactions', 'transactions_type_allowed_check');
  pgm.addConstraint('transactions', 'transactions_type_allowed_check', {
    check: "transaction_type IN ('BUY', 'SELL', 'SPLIT')",
  });

  pgm.dropConstraint('transactions', 'transactions_shares_positive_check');
  pgm.addConstraint('transactions', 'transactions_shares_check', {
    check: `(
      transaction_type IN ('BUY', 'SELL') AND shares > 0 AND shares <= 999999999
    ) OR (
      transaction_type = 'SPLIT' AND shares <> 0 AND shares >= -999999999 AND shares <= 999999999
    )`,
  });

  pgm.dropConstraint('transactions', 'transactions_price_positive_check');
  pgm.addConstraint('transactions', 'transactions_price_check', {
    check: `(
      transaction_type IN ('BUY', 'SELL') AND price_per_share > 0 AND price_per_share <= 999999999
    ) OR (
      transaction_type = 'SPLIT' AND price_per_share >= 0 AND price_per_share <= 999999999
    )`,
  });

  pgm.dropConstraint('transactions', 'transactions_source_check');
  pgm.addConstraint('transactions', 'transactions_source_check', {
    check: "source IN ('unknown', 'manual', 'import', 'snaptrade', 'yahoo')",
  });
};

/**
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
exports.down = (pgm) => {
  pgm.sql("DELETE FROM transactions WHERE transaction_type = 'SPLIT'");

  pgm.dropConstraint('transactions', 'transactions_source_check');
  pgm.addConstraint('transactions', 'transactions_source_check', {
    check: "source IN ('unknown', 'manual', 'import', 'snaptrade')",
  });

  pgm.dropConstraint('transactions', 'transactions_price_check');
  pgm.addConstraint('transactions', 'transactions_price_positive_check', {
    check: 'price_per_share > 0 AND price_per_share <= 999999999',
  });

  pgm.dropConstraint('transactions', 'transactions_shares_check');
  pgm.addConstraint('transactions', 'transactions_shares_positive_check', {
    check: 'shares > 0 AND shares <= 999999999',
  });

  pgm.dropConstraint('transactions', 'transactions_type_allowed_check');
  pgm.addConstraint('transactions', 'transactions_type_allowed_check', {
    check: "transaction_type IN ('BUY', 'SELL')",
  });

  pgm.sql('ALTER TABLE transactions ALTER COLUMN transaction_type TYPE varchar(4)');
};
