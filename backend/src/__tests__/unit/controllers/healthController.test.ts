import { pingDatabase } from '../../../config/db.js';
import {
  DATABASE_STATUS_DOWN,
  DATABASE_STATUS_UP,
  HEALTH_STATUS_OK,
  HEALTH_STATUS_UNAVAILABLE,
} from '../../../constants.js';
import { getLiveness, getReadiness } from '../../../controllers/healthController.js';
import { asResponse, createMockRequest, createMockResponse } from './httpMocks.js';

jest.mock('../../../config/db.js', () => ({
  pingDatabase: jest.fn(),
}));

const mockedPing = pingDatabase as jest.MockedFunction<typeof pingDatabase>;

describe('healthController', () => {
  it('reports liveness without asking the database', () => {
    const res = createMockResponse();

    getLiveness(createMockRequest(), asResponse(res));

    expect(mockedPing).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({
      status: HEALTH_STATUS_OK,
      timestamp: expect.any(String),
    });
  });

  it('reports readiness when the database answers', async () => {
    mockedPing.mockResolvedValueOnce(undefined);
    const res = createMockResponse();

    await getReadiness(createMockRequest(), asResponse(res));

    expect(res.json).toHaveBeenCalledWith({
      status: HEALTH_STATUS_OK,
      database: DATABASE_STATUS_UP,
      timestamp: expect.any(String),
    });
  });

  it('returns 503 when the database cannot be reached', async () => {
    mockedPing.mockRejectedValueOnce(new Error('connection refused'));
    const res = createMockResponse();

    await getReadiness(createMockRequest(), asResponse(res));

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      status: HEALTH_STATUS_UNAVAILABLE,
      database: DATABASE_STATUS_DOWN,
      timestamp: expect.any(String),
    });
  });
});
