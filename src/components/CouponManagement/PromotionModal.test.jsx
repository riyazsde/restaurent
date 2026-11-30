jest.mock('../common/Modal', () => {
    const React = require('react');
    return ({ children, isOpen }) => (isOpen ? React.createElement('div', null, children) : null);
});

jest.mock('../../hooks/queries/usePos', () => ({
    useRestaurant: () => ({ data: { currency: 'XOF' } })
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback) => (
            typeof fallback === 'string'
                ? fallback
                : fallback?.defaultValue ?? key
        )
    })
}));

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PromotionModal from './PromotionModal';

const fillRequiredPromotionFields = () => {
    fireEvent.change(screen.getByPlaceholderText('Enter coupon name'), {
        target: { value: 'Promo' }
    });
    fireEvent.change(screen.getByPlaceholderText('Enter coupon code'), {
        target: { value: 'PROMO' }
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. Happy hour discount'), {
        target: { value: 'POS' }
    });
    fireEvent.change(screen.getByPlaceholderText('50% Off on XOF 199'), {
        target: { value: 'POS promotion' }
    });
};

describe('PromotionModal redeemable coupon configuration', () => {
    it('submits structured discount and eligibility fields for POS redemption', () => {
        const onSubmit = jest.fn();
        render(
            <PromotionModal
                isOpen
                onClose={jest.fn()}
                onSubmit={onSubmit}
            />
        );

        fireEvent.change(screen.getByPlaceholderText('Enter coupon name'), {
            target: { value: 'Welcome 10%' }
        });
        fireEvent.change(screen.getByPlaceholderText('Enter coupon code'), {
            target: { value: 'welcome10' }
        });
        fireEvent.change(screen.getByPlaceholderText('e.g. Happy hour discount'), {
            target: { value: 'POS' }
        });
        fireEvent.change(screen.getByPlaceholderText('50% Off on XOF 199'), {
            target: { value: '10% off the POS order' }
        });
        fireEvent.change(screen.getByLabelText('DISCOUNT TYPE'), {
            target: { value: 'percentage' }
        });
        fireEvent.change(screen.getByLabelText(/DISCOUNT VALUE/), {
            target: { value: '10' }
        });
        fireEvent.change(screen.getByLabelText('APPLICABLE ITEM IDS'), {
            target: { value: '101, 102' }
        });

        fireEvent.click(screen.getByRole('button', { name: 'SAVE' }));

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
            coupon_code: 'WELCOME10',
            category: 'POS',
            discount_type: 'percentage',
            discount_value: 10,
            applicable_item_ids: [101, 102],
            Status: true
        }));
    });

    it('rejects a partial structured discount rule', () => {
        const onSubmit = jest.fn();
        render(
            <PromotionModal
                isOpen
                onClose={jest.fn()}
                onSubmit={onSubmit}
            />
        );
        fillRequiredPromotionFields();
        fireEvent.change(screen.getByLabelText('DISCOUNT TYPE'), {
            target: { value: 'fixed' }
        });

        fireEvent.click(screen.getByRole('button', { name: 'SAVE' }));

        expect(onSubmit).not.toHaveBeenCalled();
        expect(screen.getByRole('alert')).toHaveTextContent(
            'Choose a discount type and enter a discount value greater than zero.'
        );
    });
});
