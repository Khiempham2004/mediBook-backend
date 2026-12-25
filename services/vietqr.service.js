
const { generateQR } = require('vietqr');

async function createBankQR(payment) {
    const bankBin = process.env.BANK_BIN;
    const accountNumber = process.env.BANK_ACCOUNT_NUMBER;
    const accountName = process.env.BANK_ACCOUNT_NAME;

    if (!bankBin || !accountNumber || !accountName) {
        throw new Error('Chưa cấu hình tài khoản ngân hàng.');
    }

    const content = `MB${payment.transactionCode}`
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 25);

    const result = await generateQR({
        accountNo: accountNumber,
        accountName,
        acqId: bankBin,
        amount: payment.amount,
        addInfo: content,
    });

    if (result.code !== '00') {
        throw new Error('Không thể tạo mã QR ngân hàng.');
    }

    return {
        qrCode: result.data.qrCode,
        qrDataURL: result.data.qrDataURL,
        content,
    };
}

module.exports = { createBankQR };
