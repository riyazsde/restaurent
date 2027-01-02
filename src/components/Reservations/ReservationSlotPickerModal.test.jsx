import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ReservationSlotPickerModal from './ReservationSlotPickerModal';
import { formatUtcSlotTimeRange } from '../../utils/reservationSlotTime';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key, fallback, options) => {
            const labels = {
                'slotPicker.title': 'Book a Slot',
                'slotPicker.subtitle': 'Choose a date and preferred time slot',
                'slotPicker.availableForDate': 'Available slots for {{date}}',
                'slotPicker.confirm': 'Use selected time',
                'slotPicker.selectedTime': 'Selected: {{time}}',
                'slots.morning': 'Morning Slots',
                'form.checkingAvailability': 'Checking availability',
                'form.noTableSlots': 'No slots available'
            };
            const text = typeof fallback === 'string' ? fallback : labels[key] || key;
            const interpolation = typeof fallback === 'object' ? fallback : options;
            return interpolation
                ? text.replace('{{date}}', interpolation.date || '').replace('{{time}}', interpolation.time || '')
                : text;
        },
        i18n: { language: 'en', resolvedLanguage: 'en' }
    })
}));

describe('ReservationSlotPickerModal', () => {
    it('closes from the close button', () => {
        const onClose = jest.fn();
        render(
            <ReservationSlotPickerModal
                isOpen
                onClose={onClose}
                availableSlots={[
                    {
                        slot_id: 'slot-1',
                        date: '2026-12-22',
                        slots: 'Morning',
                        slots_time: '09:00 AM - 10:00 AM'
                    }
                ]}
                selectedDate="2026-12-22"
                onDateChange={jest.fn()}
                onSelectSlot={jest.fn()}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('selects a time and confirms it back to the reservation form', () => {
        const onClose = jest.fn();
        const onSelectSlot = jest.fn();
        const modalProps = {
            isOpen: true,
            onClose,
            availableSlots: [
                {
                    slot_id: 'slot-1',
                    date: '2026-12-22',
                    slots: 'Morning',
                    slots_time: '09:00 AM - 10:00 AM'
                }
            ],
            selectedDate: '2026-12-22',
            onDateChange: jest.fn(),
            onSelectSlot
        };
        const { rerender } = render(
            <ReservationSlotPickerModal
                {...modalProps}
                selectedSlot=""
            />
        );

        fireEvent.click(screen.getByRole('button', {
            name: formatUtcSlotTimeRange('2026-12-22', '09:00 AM - 10:00 AM')
        }));
        expect(onSelectSlot).toHaveBeenCalledWith('slot-1');
        rerender(
            <ReservationSlotPickerModal
                {...modalProps}
                selectedSlot="slot-1"
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Use selected time' }));

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
