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

### 2. Test on Different Device

#### Backend Setup

1. Start an **ngrok** tunnel for port `8000`:
   ```bash
   ngrok http 8000
   ```

2. Run the FastAPI backend server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

#### Frontend Setup

1. Update `vite.config.ts` with your ngrok tunnel URL:
   ```env
   VITE_API_BASE_URL=<ngrok_tunnel_url>
   ```

2. Start the frontend via **Cloudflare Tunnel**:
   ```bash
   # Stop any existing server and free port 8005
   kill -9 $(lsof -t -i:8005)

   # Start the dev server on port 8005
   npm run dev -- --host 0.0.0.0 --port 8005
   ```

3. Access the frontend at:
   - [https://api.prasadricemill.com](https://api.prasadricemill.com)

---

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


