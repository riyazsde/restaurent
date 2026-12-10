import React from 'react';
import { render, screen } from '@testing-library/react';
import MenuQRModal from './MenuQRModal';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key })
}));

describe('MenuQRModal', () => {
  test('shows the API QR image and links to the API public menu URL', () => {
    const qrCodeData = 'data:image/png;base64,abc';
    const menuUrl = 'https://public.example/menu/restaurant';

    render(
      <MenuQRModal
        isOpen
        onClose={jest.fn()}
        qrCodeData={qrCodeData}
        menuUrl={menuUrl}
      />
    );

    expect(screen.getByRole('img', { name: 'menuItems.qrCodeAlt' })).toHaveAttribute('src', qrCodeData);
    expect(screen.getByRole('link', { name: 'menuItems.viewMenu' })).toHaveAttribute('href', menuUrl);
  });
});
