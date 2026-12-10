import { readMenuQrData } from './menuQr';

describe('readMenuQrData', () => {
  test('uses the public menu URL and QR image returned by the API', () => {
    const qrData = {
      qr_code_data: 'data:image/png;base64,abc',
      menu_url: 'https://public.example/menu/restaurant'
    };

    expect(readMenuQrData({ success: true, data: qrData }, 'QR error')).toEqual(qrData);
  });

  test('rejects missing QR fields instead of returning a local protected route', () => {
    expect(() => readMenuQrData({ success: true, data: {} }, 'QR error')).toThrow('QR error');
  });
});
