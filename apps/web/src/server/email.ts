const SENDER = { name: 'AI Game Skills', email: 'support@mail.aigameskills.com' };

interface TransactionalEmail {
  to: string;
  subject: string;
  lines: string[];
  url: string;
  action: string;
  noticeId?: string;
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendMail(binding: SendEmail | undefined, message: TransactionalEmail) {
  if (!binding) throw new Error('Cloudflare Email Sending binding is missing');
  const { to, subject, lines, url, action, noticeId } = message;
  const body = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  return binding.send({
    from: SENDER,
    to,
    subject: `AI Game Skills · ${subject}`,
    text: [...lines, url].join('\n'),
    html: `${body}<p><a href="${escapeHtml(url)}">${escapeHtml(action)}</a></p>`,
    ...(noticeId ? { headers: { 'X-AGS-Notice-ID': noticeId } } : {}),
  });
}
