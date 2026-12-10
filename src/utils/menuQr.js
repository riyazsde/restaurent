export const readMenuQrData = (response, fallbackMessage) => {
    if (response?.success === false) {
        throw new Error(response.message || fallbackMessage);
    }

    const data = response?.data;
    if (
        typeof data?.qr_code_data !== 'string' ||
        !data.qr_code_data.trim() ||
        typeof data?.menu_url !== 'string' ||
        !data.menu_url.trim()
    ) {
        throw new Error(response?.message || fallbackMessage);
    }

    return {
        qr_code_data: data.qr_code_data,
        menu_url: data.menu_url
    };
};
