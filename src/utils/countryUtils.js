export const isCountryActive = (country) => (
    country?.Status !== false
    && country?.Status !== 'false'
    && country?.status !== false
    && country?.status !== 'false'
);

export const toCountryOption = (country) => {
    const id = country?.Country_id ?? country?.id ?? country?._id;
    const name = country?.Country_name ?? country?.name;
    if (id === undefined || id === null || !name) return null;
    return { id: String(id), name: String(name) };
};

export const toCountryIdPayload = (id) => {
    const numericId = Number(id);
    return id !== '' && Number.isFinite(numericId) ? numericId : id;
};
