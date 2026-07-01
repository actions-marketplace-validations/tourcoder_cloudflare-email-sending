# Cloudflare Email Sending (GitHub Action)

Send transactional emails from a GitHub Actions workflow using [Cloudflare Email Sending Service](https://developers.cloudflare.com/email-service/).

No Cloudflare Worker required — just an account ID and an API token.

> Cloudflare Email Sending is currently in **public beta**. The underlying API surface may change.

## Prerequisites

1. Your sending domain must be **onboarded for Email Sending** in the Cloudflare dashboard: `Compute > Email Service > Email Sending > Onboard Domain`. This sets up SPF/DKIM records.

2. Create a Cloudflare API Token with the **`Email Sending: Edit`** permission: `Dashboard → My Profile → API Tokens → Create Token`.

3. Add these as **repository secrets**:
   - `CF_ACCOUNT_ID`
   - `CF_API_TOKEN`

## Usage

```yaml
- name: Send notification email
  uses: tourcoder/cloudflare-email-sending@v1
  with:
    account_id: ${{ secrets.CF_ACCOUNT_ID }}
    api_token: ${{ secrets.CF_API_TOKEN }}
    from: notifications@yoursendingdomain.com
    to: user@example.com
    subject: "Build ${{ job.status }}"
    html: "<p>Your deployment finished with status: <b>${{ job.status }}</b></p>"
```

### Multiple recipients, CC/BCC

```yaml
- uses: tourcoder/cloudflare-email-sending@v1
  with:
    account_id: ${{ secrets.CF_ACCOUNT_ID }}
    api_token: ${{ secrets.CF_API_TOKEN }}
    from: notifications@yoursendingdomain.com
    to: alice@example.com, bob@example.com
    cc: manager@example.com
    subject: "Weekly report"
    text: "Report attached."
    attachments: reports/weekly.pdf
```

## Inputs

| Name | Required | Description |
|---|---|---|
| `account_id` | Yes | Cloudflare Account ID |
| `api_token` | Yes | API token with `Email Sending: Edit` permission |
| `from` | Yes | Sender address (domain must be onboarded) |
| `to` | Yes | Recipient(s), comma-separated |
| `subject` | Yes | Email subject |
| `html` | No* | HTML body |
| `text` | No* | Plain text body |
| `cc` | No | CC address(es), comma-separated |
| `bcc` | No | BCC address(es), comma-separated |
| `headers` | No | JSON object string of extra headers |
| `attachments` | No | Comma-separated local file paths (total ≤ 5 MiB) |

\* At least one of `html` or `text` is required.

## Outputs

| Name | Description |
|---|---|
| `delivered` | JSON array of addresses delivered immediately |
| `permanent_bounces` | JSON array of addresses that bounced |
| `queued` | JSON array of addresses queued for later delivery |
| `raw_response` | Full raw JSON response from Cloudflare |

## Troubleshooting

- **`E_SENDER_NOT_VERIFIED` / sender domain errors**: the `from` domain hasn't been onboarded for Email Sending yet — do this in the Cloudflare dashboard first.
- **HTTP 403**: check that the API token has the `Email Sending: Edit` permission scoped to the
  right account.

## License

[MIT](/LICENSE)
