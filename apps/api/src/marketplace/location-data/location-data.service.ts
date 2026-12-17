import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
} from '@nestjs/common';

type MarketplaceRegion = { code: string; name: string };
type PhotonFeature = {
  properties: Record<string, unknown>;
  geometry: { coordinates: [number, number] };
};

const WILAYAH_API = 'https://wilayah.id/api';
const PHOTON_API = 'https://photon.komoot.io/api/';
const MAX_SEARCH_LENGTH = 250;
const MAX_SEARCH_RESULTS = 30;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMarketplaceRegion(value: unknown): value is MarketplaceRegion {
  return (
    isRecord(value) &&
    typeof value.code === 'string' &&
    typeof value.name === 'string'
  );
}

function isPhotonFeature(value: unknown): value is PhotonFeature {
  if (!isRecord(value) || !isRecord(value.properties)) return false;
  if (!isRecord(value.geometry)) return false;
  const coordinates = value.geometry.coordinates;
  return (
    Array.isArray(coordinates) &&
    coordinates.length === 2 &&
    typeof coordinates[0] === 'number' &&
    typeof coordinates[1] === 'number'
  );
}

@Injectable()
export class MarketplaceLocationDataService {
  async getRegions(level?: string, parentCode?: string) {
    let path: string;
    if (level === 'provinces') {
      if (parentCode) {
        throw new BadRequestException('Kode induk tidak diperlukan untuk provinsi.');
      }
      path = 'provinces.json';
    } else if (level === 'regencies' || level === 'districts') {
      const parentCodePattern =
        level === 'regencies' ? /^\d{2}$/ : /^\d{2}\.\d{2}$/;
      if (!parentCode || !parentCodePattern.test(parentCode)) {
        throw new BadRequestException('Kode wilayah induk tidak valid.');
      }
      path = `${level}/${encodeURIComponent(parentCode)}.json`;
    } else {
      throw new BadRequestException('Tingkat wilayah tidak valid.');
    }

    const result = await this.getJson(`${WILAYAH_API}/${path}`);
    if (
      !isRecord(result) ||
      !Array.isArray(result.data) ||
      !result.data.every(isMarketplaceRegion)
    ) {
      throw new BadGatewayException('Format data wilayah dari penyedia tidak valid.');
    }
    return { data: result.data };
  }

  async search(query?: string, limitValue?: string) {
    if (
      typeof query !== 'string' ||
      query.trim().length < 3 ||
      query.trim().length > MAX_SEARCH_LENGTH
    ) {
      throw new BadRequestException(
        `Kata pencarian alamat harus berisi 3-${MAX_SEARCH_LENGTH} karakter.`,
      );
    }
    const limit = limitValue === undefined ? 6 : Number(limitValue);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_SEARCH_RESULTS) {
      throw new BadRequestException(
        `Jumlah saran alamat harus antara 1-${MAX_SEARCH_RESULTS}.`,
      );
    }

    const params = new URLSearchParams({
      q: query.trim(),
      limit: String(limit),
    });
    const result = await this.getJson(`${PHOTON_API}?${params.toString()}`);
    if (
      !isRecord(result) ||
      !Array.isArray(result.features) ||
      !result.features.every(isPhotonFeature)
    ) {
      throw new BadGatewayException(
        'Format saran alamat dari penyedia tidak valid.',
      );
    }
    return { features: result.features };
  }

  private async getJson(url: string): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new GatewayTimeoutException(
          'Penyedia data lokasi tidak merespons tepat waktu.',
        );
      }
      throw new BadGatewayException(
        'Penyedia data lokasi tidak dapat dihubungi.',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        `Penyedia data lokasi merespons dengan status ${response.status}.`,
      );
    }

    try {
      return await response.json();
    } catch {
      throw new BadGatewayException(
        'Penyedia data lokasi mengirim respons yang tidak valid.',
      );
    }
  }
}
