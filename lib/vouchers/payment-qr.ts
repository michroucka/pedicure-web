import QRCode from "qrcode";

// PNG, not SVG: e-mail clients (Outlook, Gmail) don't render inline SVG.
export async function renderPaymentQrPng(spayd: string): Promise<Buffer> {
    return QRCode.toBuffer(spayd, {
        type: "png",
        errorCorrectionLevel: "M",
        margin: 2,
        width: 360,
    });
}
