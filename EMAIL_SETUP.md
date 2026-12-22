# Configurazione Email OkClient (`teamokclient@gmail.com`)

Tutte le email transazionali di **Ok Client Manager** e **Ok Client Chat** (benvenuto alla registrazione, recupero password, recupero username/email, codice verifica telefono via email e alert di sicurezza) utilizzano di default il mittente:

- **From**: `OkClient Team <teamokclient@gmail.com>`
- **Reply-To**: `teamokclient@gmail.com`

> Nessuna credenziale o chiave è salvata nel codice o nel client. Se nessun provider è configurato nell'ambiente Cloudflare Workers, l'app **non finge mai l'invio**: registra ogni tentativo nella collection D1 `auth_outbox` con `status: "queued_no_provider"`, `emailProviderConfigured: false`, `from: "OkClient Team <teamokclient@gmail.com>"` e mostra un avviso chiaro all'utente. La registrazione continua comunque a funzionare senza errori e le email di benvenuto/promemoria restano predisposte per il retry.

---

## Opzione 1 (Consigliata su Cloudflare Workers): Brevo API

Brevo utilizza HTTPS `fetch()` nativo (`https://api.brevo.com/v3/smtp/email`) e supporta un indirizzo Gmail verificato come mittente singolo (`teamokclient@gmail.com`).

1. Crea/accedi a un account Brevo e aggiungi `teamokclient@gmail.com` in **Senders, Domains & Dedicated IPs -> Senders** (conferma il link di verifica ricevuto nella casella `teamokclient@gmail.com`).
2. Genera una API Key in **SMTP & API -> API Keys**.
3. Imposta il secret su **entrambi** i Worker Cloudflare (`ok-client-manager` e `ok-client-chat`):

```bash
# In "Ok Client Manager"
npx wrangler secret put BREVO_API_KEY

# In "Ok Client Chat"
npx wrangler secret put BREVO_API_KEY
```

---

## Opzione 2: Gmail SMTP diretto (`smtp.gmail.com:465` TLS)

Usa direttamente l'account Google `teamokclient@gmail.com` tramite una **Password per le app** (App Password a 16 caratteri) con connessione TLS su `smtp.gmail.com:465` (supportata in Cloudflare Workers con `nodejs_compat`).

1. Attiva la verifica in 2 passaggi sull'account Google `teamokclient@gmail.com`.
2. Genera una **Password per le app** in *Account Google -> Sicurezza -> Password per le app* (es. nome `OkClient Workers`).
3. Imposta il secret su **entrambi** i Worker Cloudflare (`ok-client-manager` e `ok-client-chat`):

```bash
# In "Ok Client Manager"
npx wrangler secret put GMAIL_SMTP_APP_PASSWORD

# In "Ok Client Chat"
npx wrangler secret put GMAIL_SMTP_APP_PASSWORD
```

---

## Variabili d'ambiente / Secret supportati

| Nome variabile | Tipo | Obbligatoria | Valore predefinito | Descrizione |
| --- | --- | --- | --- | --- |
| `BREVO_API_KEY` | Secret | Sì (per Opzione 1) | — | Chiave API Brevo per invio HTTPS con sender verificato `teamokclient@gmail.com`. |
| `GMAIL_SMTP_APP_PASSWORD` | Secret | Sì (per Opzione 2) | — | App Password Google per `teamokclient@gmail.com` (usata su SMTP TLS). |
| `GMAIL_SMTP_USER` | Var / Secret | No | `teamokclient@gmail.com` | Username SMTP Gmail (override opzionale). |
| `GMAIL_SMTP_HOST` | Var | No | `smtp.gmail.com` | Host SMTP Gmail. |
| `GMAIL_SMTP_PORT` | Var | No | `465` | Porta SMTP (`465` implicit TLS consigliata; supportata anche `587` STARTTLS). |
| `EMAIL_PROVIDER` | Var | No | `auto` | Forza un provider specifico: `auto`, `brevo`, `gmail_smtp` o `resend`. |
| `EMAIL_FROM_NAME` | Var | No | `OkClient Team` | Nome visualizzato del mittente. |
| `EMAIL_FROM_ADDRESS` | Var | No | `teamokclient@gmail.com` | Indirizzo mittente From. |
| `EMAIL_REPLY_TO` | Var | No | `teamokclient@gmail.com` | Indirizzo Reply-To. |
| `RESEND_API_KEY` | Secret | No (fallback) | — | Fallback opzionale (nota: Resend richiede un dominio verificato e non consente `@gmail.com` come From). |
| `RESEND_FROM_EMAIL` | Var | No | `OkClient Team <teamokclient@gmail.com>` | Override mittente solo per fallback Resend. |

### Priorità in modalità `EMAIL_PROVIDER=auto`
1. `BREVO_API_KEY` -> invio via **Brevo API**
2. `GMAIL_SMTP_APP_PASSWORD` -> invio via **Gmail SMTP TLS**
3. `RESEND_API_KEY` -> invio via **Resend API**
4. Nessun secret presente -> `emailProviderConfigured: false`, salvataggio in D1 `auth_outbox` (`status: "queued_no_provider"`).

---

## Outbox D1 e Retry

- Ogni email transazionale è tracciata nella collection D1 `auth_outbox` con: `kind`, `from`, `replyTo`, `targetEmail`, `subject`, `status`, `provider`, `channel`, `retryable`, `retryCount`, `lastAttemptAt`, `reason`, `createdAt`.
- Nessuna password e nessun codice monouso in chiaro viene mai salvato nell'outbox.
- Una volta inseriti i secret su Cloudflare, un Manager autenticato può rilanciare le email in coda idonee (benvenuto / promemoria username) tramite `POST /api/auth/outbox/retry`.
