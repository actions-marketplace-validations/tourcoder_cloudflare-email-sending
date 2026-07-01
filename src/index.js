const core = require('@actions/core');
const fs = require('fs');
const path = require('path');

const MAX_TOTAL_BYTES = 5 * 1024 * 1024; // 5 MiB, per Cloudflare Email Service limit

const MIME_MAP = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.json': 'application/json',
  '.zip': 'application/zip',
  '.html': 'text/html',
};

function guessMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

function splitList(value) {
  if (!value) return [];
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function buildAttachments(input) {
  const filePaths = splitList(input);
  let totalBytes = 0;
  const attachments = filePaths.map((filePath) => {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Attachment file not found: ${filePath}`);
    }
    const buffer = fs.readFileSync(filePath);
    totalBytes += buffer.length;
    return {
      filename: path.basename(filePath),
      content: buffer.toString('base64'),
      contentType: guessMimeType(filePath),
    };
  });

  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new Error(
      `Total attachment size (${totalBytes} bytes) exceeds Cloudflare's 5 MiB limit for the whole message.`
    );
  }

  return attachments;
}

function parseHeaders(input) {
  if (!input) return undefined;
  try {
    return JSON.parse(input);
  } catch (err) {
    throw new Error(`"headers" input must be valid JSON: ${err.message}`);
  }
}

async function run() {
  try {
    const accountId = core.getInput('account_id', { required: true });
    const apiToken = core.getInput('api_token', { required: true });
    const from = core.getInput('from', { required: true });
    const to = core.getInput('to', { required: true });
    const subject = core.getInput('subject', { required: true });
    const html = core.getInput('html');
    const text = core.getInput('text');
    const cc = core.getInput('cc');
    const bcc = core.getInput('bcc');
    const headersInput = core.getInput('headers');
    const attachmentsInput = core.getInput('attachments');

    if (!html && !text) {
      throw new Error('You must provide at least one of "html" or "text" input.');
    }

    const body = {
      from,
      to: splitList(to).length > 1 ? splitList(to) : to,
      subject,
    };

    if (html) body.html = html;
    if (text) body.text = text;
    if (cc) body.cc = splitList(cc).length > 1 ? splitList(cc) : cc;
    if (bcc) body.bcc = splitList(bcc).length > 1 ? splitList(bcc) : bcc;

    const headers = parseHeaders(headersInput);
    if (headers) body.headers = headers;

    const attachments = buildAttachments(attachmentsInput);
    if (attachments.length > 0) body.attachments = attachments;

    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/email/sending/send`;

    core.info(`Sending email via Cloudflare Email Sending Service to: ${body.to}`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.success === false) {
      const errMessages = data?.errors?.map((e) => `[${e.code}] ${e.message}`).join('; ') || response.statusText;
      throw new Error(`Cloudflare API request failed (HTTP ${response.status}): ${errMessages}`);
    }

    const result = data.result || {};
    const delivered = result.delivered || [];
    const permanentBounces = result.permanent_bounces || [];
    const queued = result.queued || [];

    core.setOutput('delivered', JSON.stringify(delivered));
    core.setOutput('permanent_bounces', JSON.stringify(permanentBounces));
    core.setOutput('queued', JSON.stringify(queued));
    core.setOutput('raw_response', JSON.stringify(data));

    if (permanentBounces.length > 0) {
      core.warning(`Some recipients permanently bounced: ${permanentBounces.join(', ')}`);
    }

    core.info(`Email accepted. Delivered: ${delivered.length}, Queued: ${queued.length}, Bounced: ${permanentBounces.length}`);
  } catch (error) {
    core.setFailed(error.message);
  }
}

run();
