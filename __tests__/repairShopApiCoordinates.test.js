import apiClient from '../src/api/apiClient';
import {
  deduplicateRepairShops,
  fetchNearbyRepairShops,
} from '../src/services/repairShopApi';

jest.mock('../src/api/apiClient', () => ({
  get: jest.fn().mockResolvedValue({ data: { status: 'success', data: [] } }),
}));

describe('repair shop search coordinates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('requires an explicit location instead of sending a hidden default', async () => {
    await expect(fetchNearbyRepairShops()).rejects.toThrow('Choose a valid map location');
    await expect(fetchNearbyRepairShops({ latitude: null, longitude: null })).rejects.toThrow('Choose a valid map location');
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('accepts zero latitude and longitude as real coordinates', async () => {
    await fetchNearbyRepairShops({ latitude: 0, longitude: 0 });
    expect(apiClient.get).toHaveBeenCalledWith('/repair-shops/nearby', expect.objectContaining({
      params: expect.objectContaining({ latitude: 0, longitude: 0 }),
    }));
  });

  it('deduplicates identical address/coordinate shops and keeps the richer record', () => {
    const deduped = deduplicateRepairShops([
      {
        id: 9,
        name: 'Calapan SpeedAuto Certified Service Center',
        address: 'JP Rizal St, Calapan City, Oriental Mindoro',
        latitude: 13.4117,
        longitude: 121.1803,
        vehicle_category: 'car',
        opening_hours: null,
        phone: '+63 920 777 5678',
      },
      {
        id: 15,
        name: 'Calapan SpeedAuto Service Center',
        address: 'JP Rizal St, Calapan City, Oriental Mindoro',
        latitude: 13.4117,
        longitude: 121.1803,
        vehicle_category: 'car',
        opening_hours: '8:00 AM - 5:00 PM',
        phone: '+63 920 777 5678',
      },
      {
        id: 24,
        name: 'Black Circle Moto - Pinamalayan',
        address: '2FPJ+Q4F, NEW CENTRO, Pinamalayan, Oriental Mindoro',
        latitude: 13.0375958,
        longitude: 121.4801833,
        vehicle_category: 'all',
        opening_hours: '7:00 AM - 5:00 PM',
      },
    ]);

    expect(deduped).toHaveLength(2);
    expect(deduped.map((s) => s.id)).toEqual([15, 24]);
  });
});
