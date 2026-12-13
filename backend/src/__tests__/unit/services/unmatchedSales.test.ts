import {
  findUnmatchedSaleIds,
  type LedgerSaleCandidate,
} from '../../../services/unmatchedSales.js';

function flow(
  overrides: Partial<LedgerSaleCandidate> & Pick<LedgerSaleCandidate, 'id' | 'type'>
): LedgerSaleCandidate {
  return {
    date: '2026-07-08',
    ticker: 'AAPL',
    shares: 1,
    ...overrides,
  };
}

describe('findUnmatchedSaleIds', () => {
  it('marks a sale that has no purchase of that ticker', () => {
    const unmatched = findUnmatchedSaleIds([
      flow({ id: 'sell-aapl', type: 'SELL', shares: 4 }),
      flow({ id: 'buy-msft', type: 'BUY', ticker: 'MSFT', date: '2026-04-13' }),
    ]);

    expect([...unmatched]).toEqual(['sell-aapl']);
  });

  it('keeps a sale that earlier buys cover, including a buy on the same day', () => {
    const unmatched = findUnmatchedSaleIds([
      flow({ id: 'sell-same-day', type: 'SELL', date: '2026-03-22', shares: 2 }),
      flow({ id: 'buy-same-day', type: 'BUY', date: '2026-03-22', shares: 2 }),
      flow({ id: 'buy-later', type: 'BUY', date: '2026-04-01', shares: 5 }),
      flow({ id: 'sell-covered', type: 'SELL', date: '2026-04-05', shares: 5 }),
    ]);

    expect(unmatched.size).toBe(0);
  });

  it('matches a sale of the shares left after a reverse split', () => {
    const unmatched = findUnmatchedSaleIds([
      flow({ id: 'buy', type: 'BUY', date: '2022-06-01', shares: 10 }),
      flow({ id: 'split', type: 'SPLIT', date: '2025-03-24', shares: -9 }),
      flow({ id: 'sell', type: 'SELL', date: '2025-04-01', shares: 1 }),
    ]);

    expect(unmatched.size).toBe(0);
  });

  it('marks a sale larger than the shares bought before it', () => {
    const unmatched = findUnmatchedSaleIds([
      flow({ id: 'buy', type: 'BUY', shares: 2 }),
      flow({ id: 'sell-too-many', type: 'SELL', shares: 3 }),
    ]);

    expect([...unmatched]).toEqual(['sell-too-many']);
  });

  it('does not let a later purchase cover an earlier sale', () => {
    const unmatched = findUnmatchedSaleIds([
      flow({ id: 'sell-first', type: 'SELL', date: '2026-01-01' }),
      flow({ id: 'buy-after', type: 'BUY', date: '2026-02-01' }),
    ]);

    expect([...unmatched]).toEqual(['sell-first']);
  });
});
