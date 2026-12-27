const readNumber = (...values) => {
    for (const value of values) {
        if (value === null || value === undefined || value === '') continue;
        const number = Number(value);
        if (Number.isFinite(number)) return number;
    }
    return null;
};

export const summarizeReportTopSellers = (rawSellers = []) => {
    const sellers = (Array.isArray(rawSellers) ? rawSellers : [])
        .map(item => {
            const name = item?.item_name ?? item?.itemName ?? item?.name;
            const quantity = readNumber(
                item?.total_quantity_sold,
                item?.totalQuantitySold,
                item?.quantity_sold,
                item?.quantitySold,
                item?.qty
            );
            const revenue = readNumber(
                item?.item_price,
                item?.total_revenue,
                item?.totalRevenue,
                item?.revenue,
                item?.amount
            );

            return { ...item, item_name: name, quantity, revenue };
        })
        .filter(item =>
            item.item_name &&
            item.item_name !== 'Unknown' &&
            item.quantity !== null &&
            item.quantity > 0
        )
        .sort((a, b) => b.quantity - a.quantity);

    const totalQuantity = sellers.reduce((total, item) => total + item.quantity, 0);
    const hasCompleteRevenue = sellers.length > 0 && sellers.every(item => item.revenue !== null);
    const totalRevenue = hasCompleteRevenue
        ? sellers.reduce((total, item) => total + item.revenue, 0)
        : null;

    return {
        sellers: sellers.map(item => ({
            ...item,
            quantityShare: totalQuantity > 0
                ? Number(((item.quantity / totalQuantity) * 100).toFixed(1))
                : 0
        })),
        totalQuantity,
        totalRevenue
    };
};
