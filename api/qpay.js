export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const QPAY_URL = 'https://merchant-sandbox.qpay.mn/v2';
  const QPAY_USER = 'TEST_MERCHANT';
  const QPAY_PASS = '123456';
  const INVOICE_CODE = 'TEST_INVOICE';

  const action = req.query.action || '';

  try {
    if (action === 'create_invoice') {
      const { amount, description } = req.body || {};
      if (!amount || amount <= 0) return res.status(400).json({ error: 'Дүн буруу' });

      const tokenRes = await fetch(QPAY_URL + '/auth/token', {
        method: 'POST',
        headers: { 'Authorization': 'Basic ' + Buffer.from(QPAY_USER + ':' + QPAY_PASS).toString('base64') }
      });
      if (!tokenRes.ok) return res.status(500).json({ error: 'QPay нэвтрэхэд алдаа' });
      const { access_token } = await tokenRes.json();

      const invoiceRes = await fetch(QPAY_URL + '/invoice', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoice_code: INVOICE_CODE,
          sender_invoice_no: 'INV-' + Date.now(),
          invoice_receiver_code: 'terminal',
          amount: parseFloat(amount),
          invoice_description: description || 'Төлбөр',
          callback_url: 'https://example.mn/callback'
        })
      });
      if (!invoiceRes.ok) return res.status(500).json({ error: 'Invoice алдаа' });
      const data = await invoiceRes.json();
      return res.status(200).json({ success: true, invoice_id: data.invoice_id || '', qr_image: data.qr_image || '', urls: data.urls || [] });

    } else if (action === 'check_payment') {
      const { invoice_id } = req.body || {};
      if (!invoice_id) return res.status(400).json({ error: 'Invoice ID шаардлагатай' });

      const tokenRes = await fetch(QPAY_URL + '/auth/token', {
        method: 'POST',
        headers: { 'Authorization': 'Basic ' + Buffer.from(QPAY_USER + ':' + QPAY_PASS).toString('base64') }
      });
      const { access_token } = await tokenRes.json();

      const checkRes = await fetch(QPAY_URL + '/payment/check', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ object_type: 'INVOICE', object_id: invoice_id })
      });
      const checkData = await checkRes.json();
      let paid = false;
      if (checkData.rows) { for (const row of checkData.rows) { if (row.payment_status === 'PAID') { paid = true; break; } } }
      return res.status(200).json({ paid });
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
