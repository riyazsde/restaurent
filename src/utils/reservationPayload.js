export const toReservationDateTimeISO = (dateValue, timeValue) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateValue || ''))
        || !/^\d{2}:\d{2}$/.test(String(timeValue || ''))) {
        return null;
    }

    const dateTime = new Date(`${dateValue}T${timeValue}:00.000Z`);
    if (Number.isNaN(dateTime.getTime())) return null;

    const isoValue = dateTime.toISOString();
    return isoValue.slice(0, 16) === `${dateValue}T${timeValue}` ? isoValue : null;
};

export const buildReservationCreatePayload = ({
    reservationsOnline,
    customerId,
    slot,
    slotsTime,
    title,
    floor,
    capacity,
    peopleCount,
    paymentStatus,
    tableId,
    dateTime,
    notes,
    additionalTableId
}) => ({
    Reservations_online: reservationsOnline,
    Customer_id: customerId,
    slots: slot,
    slots_time: slotsTime,
    title,
    Floor: floor,
    Capacity_count: capacity,
    people_count: peopleCount,
    PaymentStatus: paymentStatus,
    Table_id: tableId,
    Date_time: dateTime,
    Notes: notes,
    Status: true,
    ...(additionalTableId !== undefined && additionalTableId !== null
        ? { Addone_Table_id: additionalTableId }
        : {})
});
