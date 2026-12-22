const crypto = require('crypto');

const config = () => ({
  partnerCode: process.env.MOMO_PARTNER_CODE,
  accessKey: process.env.MOMO_ACCESS_KEY,
  secretKey: process.env.MOMO_SECRET_KEY,
  endpoint: process.env.MOMO_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/create',
  returnUrl: process.env.MOMO_RETURN_URL,
  ipnUrl: process.env.MOMO_IPN_URL,
});

function isConfigured() {
  return configurationStatus().ready;
}

function configurationStatus() {
  const c = config();
  const missing = ['MOMO_PARTNER_CODE', 'MOMO_ACCESS_KEY', 'MOMO_SECRET_KEY']
    .filter((key) => !process.env[key]?.trim());
  const validPublicUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    } catch {
      return false;
    }
  };
  if (!validPublicUrl(c.returnUrl)) missing.push('MOMO_RETURN_URL (URL HTTPS công khai)');
  if (!validPublicUrl(c.ipnUrl)) missing.push('MOMO_IPN_URL (URL HTTPS công khai)');
  return { ready: missing.length === 0, missing };
}

function sign(data, secretKey = config().secretKey) {
  const raw = Object.keys(data)
    .filter((key) => key !== 'signature' && data[key] !== undefined && data[key] !== null)
    .sort()
    .map((key) => `${key}=${data[key]}`)
    .join('&');
  return crypto.createHmac('sha256', secretKey).update(raw, 'utf8').digest('hex');
}

function validSignature(data) {
  if (!data?.signature || !config().secretKey) return false;
  const signedData = data.accessKey ? data : { ...data, accessKey: config().accessKey };
  const expected = Buffer.from(sign(signedData));
  const received = Buffer.from(String(data.signature));
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

async function createCheckout(payment) {
  const c = config();
  const status = configurationStatus();
  if (!status.ready) {
    const error = new Error(`Chưa cấu hình MoMo: ${status.missing.join(', ')}.`);
    error.status = 503;
    throw error;
  }
  const requestId = `MBR-${payment._id}-${Date.now()}`;
  const payload = {
    partnerCode: c.partnerCode,
    accessKey: c.accessKey,
    requestId,
    amount: String(Math.round(payment.amount)),
    orderId: payment.transactionCode,
    orderInfo: `Thanh toan lich kham ${payment.transactionCode}`,
    redirectUrl: c.returnUrl,
    ipnUrl: c.ipnUrl,
    requestType: 'captureWallet',
    extraData: '',
    lang: 'vi',
  };
  payload.signature = sign(payload);
  let response;
  try {
    response = await fetch(c.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(35000),
    });
  } catch (error) {
    error.status = 502;
    throw error;
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || Number(result.resultCode) !== 0 || !result.payUrl) {
    const error = new Error(result.message || 'MoMo không tạo được phiên thanh toán.');
    error.status = 502;
    throw error;
  }
  if (!validSignature(result)) {
    const error = new Error('Chữ ký phản hồi MoMo không hợp lệ.');
    error.status = 502;
    throw error;
  }
  return { requestId, payUrl: result.payUrl, qrCodeUrl: result.qrCodeUrl || null };
}

module.exports = { config, isConfigured, configurationStatus, sign, validSignature, createCheckout };
