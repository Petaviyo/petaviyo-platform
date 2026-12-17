import { BadGatewayException, BadRequestException } from '@nestjs/common';

import { MarketplaceLocationDataService } from './location-data.service.js';

describe('MarketplaceLocationDataService', () => {
  const fetchMock = vi.fn();
  const service = new MarketplaceLocationDataService();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads province data from the fixed wilayah provider URL', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ data: [{ code: '31', name: 'DKI Jakarta' }] }),
        { status: 200 },
      ),
    );

    await expect(service.getRegions('provinces')).resolves.toEqual({
      data: [{ code: '31', name: 'DKI Jakarta' }],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://wilayah.id/api/provinces.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('rejects invalid region parameters without making an upstream request', async () => {
    await expect(service.getRegions('districts', 'not-a-code')).rejects
      .toBeInstanceOf(BadRequestException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts dotted regency codes when loading districts', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ data: [{ code: '31.74.01', name: 'Tebet' }] }),
        { status: 200 },
      ),
    );

    await expect(service.getRegions('districts', '31.74')).resolves.toEqual({
      data: [{ code: '31.74.01', name: 'Tebet' }],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://wilayah.id/api/districts/31.74.json',
      expect.any(Object),
    );
  });

  it('queries Photon without an unsupported language parameter', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ features: [] }), { status: 200 }),
    );

    await expect(service.search('Bandung', '6')).resolves.toEqual({
      features: [],
    });
    const requestUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(requestUrl.origin).toBe('https://photon.komoot.io');
    expect(requestUrl.searchParams.get('q')).toBe('Bandung');
    expect(requestUrl.searchParams.get('limit')).toBe('6');
    expect(requestUrl.searchParams.has('lang')).toBe(false);
  });

  it('reports an unavailable upstream location provider', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(service.search('Bandung')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});
