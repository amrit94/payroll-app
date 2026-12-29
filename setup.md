# Setup & Deployment Guide

Quick reference for running the **Payroll** app in local testing, remote device testing, and production environments.

---

## 🧪 Test Server
### 1. Test on Same Device

Run both the backend and frontend together using the unified launcher script:

```bash
./run_app.sh
```

> See [README.md](./README.md) for default local URLs and quickstart details.

---

### 2. Test on FE on Mobile
1. Start an **ngrok** tunnel for port `8000` - Backend
   ```bash
   ngrok http 8000
   ```
2. Start an **ngrok** tunnel for port `5173` - Frontend
   ```bash
   ngrok http 5173
   ```
3. Update `vite.config.ts` with your ngrok tunnel URL:
   ```env
   VITE_API_BASE_URL=<ngrok_tunnel_url>
   ```

## 🚀 Production Server

> [!CAUTION]
> - Keep the `.env` file safe at all times.
> - **Do not use these codes for testing or in AI:** `prm_payroll-production` (`FE`, `BE`).

### Copy from Dev to Prod

| Step | Directory | Action |
| :---: | :--- | :--- |
| **1** | **Dev** | Copy all files **except:** `db`, `.env`, `.gitignore` |
| **2** | **Prod** | Delete all files **except:** `bin`, `db`, `.env`, `.gitignore` |
| **3** | **Prod** | Paste the copied files from Dev |

---

### Hosting & Accounts

| Service | Purpose | Dashboard / Details | Server URL | Account |
| :--- | :--- | :--- | :--- | :--- |
| **Vercel** | Frontend | [vercel.com/amrit-prm](https://vercel.com/amrit-prm) | [app.prasadricemill.com](https://app.prasadricemill.com) | `kramrit6@gmail.com` |
| **FastAPI Cloud** | Backend | FastAPI Cloud dashboard | [api.prasadricemill.com](https://api.prasadricemill.com) | `kramrit6@gmail.com` |
| **GitHub** | Source Code | Source repository | — | `kramrit6@gmail.com` |
| **NeonDB** | Database | -- | — | `kramrit6@gmail.com` |


