// ============================================================
// sender.js - WhatsApp & Gmail API Send Logic
// ============================================================

let sendMode = 'whatsapp'; 
let selectedRows = [];
let googleToken = null;
let tokenClient = null;

const HTML_LAPTOP_TEMPLATE = `
<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7f6; margin: 0; padding: 0; direction: ltr; }
  .container { max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); }
  .header { background: linear-gradient(135deg, #3b82f6, #8b5cf6); padding: 30px 20px; text-align: center; color: white; }
  .header h1 { margin: 0; font-size: 24px; }
  .content { padding: 30px; color: #333; line-height: 1.6; }
  .content p { font-size: 16px; margin-bottom: 20px; }
  .product-box { border: 2px solid #f0f0f0; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 25px; }
  .product-img { max-width: 100%; height: auto; border-radius: 8px; margin-bottom: 15px; }
  .price-tag { font-size: 22px; color: #ef4444; font-weight: bold; }
  .old-price { text-decoration: line-through; color: #999; font-size: 16px; margin-right: 10px; }
  .btn { display: inline-block; padding: 14px 30px; background-color: #10b981; color: white; text-decoration: none; border-radius: 30px; font-weight: bold; font-size: 16px; transition: background 0.3s; }
  .btn:hover { background-color: #059669; }
  .footer { background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #eee; }
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Exclusive Offer for Your Company</h1>
    </div>
    <div class="content">
      <p>Hello <strong>{name}</strong>,</p>
      <p>As part of the success of <strong>{company}</strong>, we are pleased to offer you an exclusive deal to upgrade your equipment and boost productivity.</p>
      
      <div class="product-box">
        <img src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=600&q=80" alt="Laptop" class="product-img" />
        <h2 style="margin: 0 0 10px 0; color: #1e293b;">UltraBook Pro Professional Laptop</h2>
        <p style="margin: 0 0 15px 0; color: #64748b;">Powerful processor, 16GB RAM, and 4K display.</p>
        <div class="price-tag">30% OFF <span class="old-price">$1,400</span> <span style="color:#10b981">$980</span></div>
      </div>
      
      <div style="text-align: center;">
        <a href="#" class="btn">Claim Offer Now</a>
      </div>
    </div>
    <div class="footer">
      This message was sent to {email}.<br>
      © 2026 Tech Company. All rights reserved.
    </div>
  </div>
</body>
</html>
`;

// ---- Initialize Google Auth on Load ----
window.onload = async () => {
    const s = loadSettings();
    if (s.gmailClientId) {
        // Use Code Client to get Refresh Token (Permanent Access)
        tokenClient = google.accounts.oauth2.initCodeClient({
            client_id: s.gmailClientId,
            scope: 'https://www.googleapis.com/auth/gmail.send',
            ux_mode: 'popup',
            callback: async (response) => {
                if (response.code) {
                    await exchangeCodeForTokens(response.code);
                }
            },
        });

        // Try to restore session
        const savedRefreshToken = localStorage.getItem('google_refresh_token');
        if (savedRefreshToken) {
            await refreshAccessToken(savedRefreshToken);
        }
    }
};

async function exchangeCodeForTokens(code) {
    const s = loadSettings();
    showToast('جاري تأمين الدخول الدائم...', 'info');
    
    try {
        const response = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                code: code,
                client_id: s.gmailClientId,
                client_secret: s.gmailSecret,
                redirect_uri: 'http://localhost:3000',
                grant_type: 'authorization_code',
            }),
        });

        const data = await response.json();
        if (data.access_token) {
            googleToken = data;
            if (data.refresh_token) {
                localStorage.setItem('google_refresh_token', data.refresh_token);
            }
            saveGoogleToken(data);
            updateGoogleUI(true);
            showToast('✅ تم تفعيل الدخول الدائم بنجاح', 'success');
        }
    } catch (e) {
        console.error('Exchange Error:', e);
        showToast('خطأ في تأمين الدخول الدائم', 'error');
    }
}

async function refreshAccessToken(refreshToken) {
    const s = loadSettings();
    try {
        const response = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                refresh_token: refreshToken,
                client_id: s.gmailClientId,
                client_secret: s.gmailSecret,
                grant_type: 'refresh_token',
            }),
        });

        const data = await response.json();
        if (data.access_token) {
            googleToken = data;
            saveGoogleToken(data);
            updateGoogleUI(true);
            console.log('Token refreshed automatically');
        }
    } catch (e) {
        console.error('Refresh Error:', e);
    }
}

function saveGoogleToken(token) {
    googleToken = token;
    const expiry = Date.now() + (token.expires_in * 1000) - 60000;
    localStorage.setItem('google_gmail_token', JSON.stringify({
        ...token,
        expiry: expiry
    }));
}

function updateGoogleUI(connected) {
    if (connected) {
        document.getElementById('googleLoginStatus').style.display = 'block';
        document.getElementById('btnGoogleLogin').innerHTML = '✅ متصل';
        document.getElementById('btnGoogleLogin').style.background = '#e6fffa';
    } else {
        document.getElementById('googleLoginStatus').style.display = 'none';
        document.getElementById('btnGoogleLogin').innerHTML = '👤 دخول بجوجل';
        document.getElementById('btnGoogleLogin').style.background = 'white';
    }
}

async function handleGoogleAuth() {
    if (!tokenClient) {
        showToast('يرجى التأكد من إضافة Client ID في الإعدادات', 'warning');
        return;
    }
    // Request code for permanent access
    tokenClient.requestCode();
}

// ---- Open Send Modal ----
function openSendModal(mode) {
  sendMode = mode;
  selectedRows = getSelectedRows();
  if (!selectedRows.length) return showToast('اختر صفوف أولاً', 'warning');

  if (mode === 'gmail' && !googleToken) {
      showToast('يجب تسجيل الدخول بجوجل أولاً', 'warning');
      handleGoogleAuth();
      return;
  }

  document.getElementById('sendModalTitle').textContent =
    mode === 'whatsapp' ? '💬 إرسال عبر WhatsApp' : '📧 إرسال عبر Gmail API';
  document.getElementById('sendBtnIcon').textContent = mode === 'whatsapp' ? '💬' : '📧';

  // Toggle UI elements based on mode
  document.getElementById('msgTypeContainer').style.display = mode === 'gmail' ? 'flex' : 'none';
  document.getElementById('manualContacts').value = '';
  toggleMsgType();

  const field = mode === 'whatsapp' ? 'phone' : 'email';
  const withContact = selectedRows.filter(r => getContact(r, field));
  document.getElementById('sendInfoBar').innerHTML =
    `<strong>${selectedRows.length}</strong> صف محدد — <strong>${withContact.length}</strong> لديهم ${field === 'phone' ? 'رقم هاتف' : 'إيميل'} متاح`;

  const list = document.getElementById('recipientsList');
  list.innerHTML = selectedRows.map((row, i) => {
    const name = row.title || row.name || row.ownerUsername || row.user?.name || `صف ${i + 1}`;
    const contact = getContact(row, field) || '<span style="color:var(--accent-red)">غير متاح</span>';
    return `<div class="recipient-item" id="rec_${i}">
      <div>
        <div class="recipient-name">${name}</div>
        <div class="recipient-contact">${contact}</div>
      </div>
      <span class="recipient-status status-pending" id="rec_status_${i}">انتظار</span>
    </div>`;
  }).join('');

  if (!document.getElementById('msgBody').value) {
    document.getElementById('msgBody').value =
      mode === 'whatsapp'
        ? 'مرحباً {name}،\n\nنود التواصل معكم بخصوص فرصة تعاون مميزة.\n\nنتطلع لسماع ردكم 🙏'
        : 'مرحباً {name}،\n\nنود التواصل معكم بخصوص فرصة تعاون مميزة مع شركتكم {company}.\n\nنتطلع للتواصل معكم.\n\nمع تحياتنا';
  }

  document.getElementById('sendProgress').style.display = 'none';
  document.getElementById('sendModal').style.display = 'flex';
}

function closeSendModal() {
  document.getElementById('sendModal').style.display = 'none';
}

function toggleMsgType() {
    const type = document.getElementById('msgType').value;
    if (type === 'html_laptop' && sendMode === 'gmail') {
        document.getElementById('textBodyGroup').style.display = 'none';
        document.getElementById('htmlPreviewGroup').style.display = 'block';
    } else {
        document.getElementById('textBodyGroup').style.display = 'flex';
        document.getElementById('htmlPreviewGroup').style.display = 'none';
    }
}

function previewHTMLTemplate() {
    const win = window.open('', '_blank');
    win.document.write(HTML_LAPTOP_TEMPLATE.replace(/{name}/g, 'Valued Customer').replace(/{company}/g, 'Your Company').replace(/{email}/g, 'test@example.com'));
    win.document.close();
}

function getContact(row, field) {
  if (field === 'phone') {
    const raw = row.phone || row.phoneNumber || row.phones?.[0] || row['user.phone'] || '';
    return cleanPhone(String(raw));
  }
  if (field === 'email') {
    const raw = row.email || row.emails?.[0] || row.contactInfo?.email || row['user.email'] || '';
    if (Array.isArray(row.emails) && row.emails.length > 0) return row.emails[0];
    return raw;
  }
  return '';
}

function cleanPhone(phone) {
  if (!phone || phone === 'null' || phone === 'undefined') return '';
  let p = phone.replace(/[\s\-().+]/g, '');
  if (!p) return '';
  if (p.startsWith('0') && p.length === 11) p = '20' + p.slice(1);
  return p;
}

function fillTemplate(template, row, idx) {
  const name = row.title || row.name || row.ownerUsername || row.user?.name || `عميل ${idx + 1}`;
  const company = row.title || row.name || '';
  const phone = getContact(row, 'phone') || '';
  const email = getContact(row, 'email') || '';
  const city = row.city || row.location || '';
  const address = row.address || row.street || '';
  return template
    .replace(/{name}/g, name)
    .replace(/{company}/g, company)
    .replace(/{phone}/g, phone)
    .replace(/{email}/g, email)
    .replace(/{city}/g, city)
    .replace(/{address}/g, address);
}

async function doSend() {
  const type = document.getElementById('msgType').value;
  const isHtml = type === 'html_laptop' && sendMode === 'gmail';
  const template = isHtml ? HTML_LAPTOP_TEMPLATE : document.getElementById('msgBody').value.trim();
  const subject = document.getElementById('msgSubject').value.trim() || 'عرض خاص لشركتكم';
  
  if (!template) return showToast('أدخل نص الرسالة أولاً', 'warning');

  document.getElementById('sendProgress').style.display = 'flex';
  document.getElementById('btnDoSend').disabled = true;

  const field = sendMode === 'whatsapp' ? 'phone' : 'email';
  
  // Combine selected rows with manual contacts
  let allTargets = [...selectedRows];
  
  const manualRaw = document.getElementById('manualContacts').value;
  if (manualRaw) {
      const manualLines = manualRaw.split('\n').map(l => l.trim()).filter(Boolean);
      manualLines.forEach(contact => {
          allTargets.push({
              title: 'جهة اتصال يدوية',
              [field]: contact
          });
      });
  }

  const targets = allTargets.filter(r => getContact(r, field));

  let sent = 0;
  const fill = document.getElementById('sendProgressFill');
  const txt = document.getElementById('sendProgressText');

  for (let i = 0; i < allTargets.length; i++) {
    const row = allTargets[i];
    const contact = getContact(row, field);
    // statusEl might not exist for manual rows, which is fine
    const statusEl = document.getElementById('rec_status_' + i);

    if (!contact) {
      if (statusEl) { statusEl.textContent = 'تخطي'; statusEl.className = 'recipient-status status-error'; }
      continue;
    }

    const message = fillTemplate(template, row, i);
    const filledSubject = fillTemplate(subject, row, i);

    try {
      if (sendMode === 'whatsapp') {
        await sendWhatsApp(contact, message);
      } else {
        await sendGmailAPI(contact, filledSubject, message, isHtml);
      }
      sent++;
      if (statusEl) { statusEl.textContent = 'تم ✓'; statusEl.className = 'recipient-status status-sent'; }
    } catch (e) {
      console.error(e);
      if (statusEl) { statusEl.textContent = 'خطأ'; statusEl.className = 'recipient-status status-error'; }
    }

    fill.style.width = ((i + 1) / selectedRows.length * 100) + '%';
    txt.textContent = `تم ${sent} من ${targets.length}`;
    await delay(800); 
  }

  showToast(`✅ تم الإرسال لـ ${sent} جهة`, 'success');
  document.getElementById('btnDoSend').disabled = false;
}

// ---- WhatsApp ----
async function sendWhatsApp(phone, message) {
  const s = loadSettings();
  const cleanedPhone = phone.replace(/\D/g, '');
  if (s.evoUrl && s.evoInstance && s.evoKey) {
    const url = `${s.evoUrl.replace(/\/$/, '')}/message/sendText/${s.evoInstance}`;
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': s.evoKey },
      body: JSON.stringify({ number: cleanedPhone, text: message }),
    });
    return;
  }
  window.open(`https://wa.me/${cleanedPhone}?text=${encodeURIComponent(message)}`, '_blank');
}

// ---- Gmail API Official ----
async function sendGmailAPI(to, subject, body, isHtml = false) {
    if (!googleToken) throw new Error('Google Token missing');

    const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
    const contentType = isHtml ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8';
    
    const messageParts = [
        `To: ${to}`,
        `Content-Type: ${contentType}`,
        'MIME-Version: 1.0',
        `Subject: ${utf8Subject}`,
        '',
        body,
    ];
    const message = messageParts.join('\n');

    const encodedMessage = btoa(unescape(encodeURIComponent(message)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${googleToken.access_token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            raw: encodedMessage,
        }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error.message || 'Gmail API Error');
    }
}

async function sendTestEmail() {
    const to = document.getElementById('testEmailTo').value.trim();
    if (!to) return showToast('أدخل إيميل المستلم', 'warning');
    if (!googleToken) {
        showToast('سجل دخول بجوجل أولاً', 'warning');
        handleGoogleAuth();
        return;
    }

    showToast('جاري إرسال الإيميل التجريبي...', 'info');
    try {
        await sendGmailAPI(to, 'Test Email from Apify Dashboard', HTML_LAPTOP_TEMPLATE.replace(/{name}/g, 'Beshoy').replace(/{company}/g, 'Creative Agency').replace(/{email}/g, to), true);
        showToast('✅ تم إرسال الإيميل بنجاح!', 'success');
    } catch (e) {
        showToast('❌ فشل الإرسال: ' + e.message, 'error');
    }
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }
