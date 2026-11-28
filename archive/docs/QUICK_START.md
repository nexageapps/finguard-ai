# FinGuard AI - Quick Start Guide

## 🚀 Start Everything (One Command)

```bash
./start-finguard.sh
```

This starts:
- PostgreSQL database (with sample data)
- FastAPI backend (port 8000)
- SAP UI5 frontend (port 3000)

## 🌐 Access Application

| Component | URL |
|-----------|-----|
| **SAP UI5 Frontend** | http://localhost:3000 |
| **Backend API** | http://localhost:8000 |
| **API Docs** | http://localhost:8000/docs |

## 🎯 Demo Workflow

### 1. View Dashboard
- Open: http://localhost:3000
- See 3 KPI tiles:
  * Open Cases: 3
  * High Risk: 2
  * Closed Today: 1
- View sample cases in table

### 2. Create Assessment
- Click **"New Assessment"** button
- Form pre-filled with test data:
  ```
  Invoice ID: (enter any)
  Supplier ID: (enter any)
  Invoice Amount: 15000
  PO Amount: 10000
  Bank Account Changed: ✓ (check this)
  Duplicate Reference: ☐
  ```
- Click **"Run Assessment"**

### 3. View Results
- **Risk - **Risk - **Risk - **Risk - **Risk - **Risk - **Risk - **Risk - **Risk - **RiskIFI- **Risk - **Risk - **Risk - **ROUNT_MISMATCH (Medium severity)
- **Recommendation*- **Recommendatiman inves- **Recommefore payment processing"

## 📊 Test Scenarios

### High Risk (80%)
```
Invoice Amount: 15000
PO AmountPO AmountPO AmountPO Amo�
DuDuDuDuDuDuDuDuDuDu*RDuDuDuDuDuDuDuDuls, requires investigation

### Medium Risk (40%)
`````````````````````````````````````````````nk Changed: ☐
Duplicate: ✓
```
**Result**: 1 signal, possible duplic**Result**: 1 isk (0%)
```
Invoice Amount: 10000
PO Amount: 10000
Bank Bank Bank Bank Blicate: ☐
```
**Result**: No signals, normal processing

## 🛑 Stop Application

```bash
..................................y:
................................l -f 'uv......................ill -f 'python3 -m http.server'......................ho................end not loading
```bash
# Check server
ps aups aups aups aups aups au0"ps aReps aups aups aups aups aups pyps aups aups aups erps aups aups aups aups aups au0"ps aReps aups aups aups aups aups pyps aups aups aups erps aups aups aups aups aups au0"ps aReps aups aups aups aups aups on failed
```bash
# Check status
docker compose ps

# Restart
docker compose restart db
```

## 📚 Documentation

- Full README: - Full README: - Fumd)- Full README: - Full README: - FRE- Full README: - Full README: - Fumd)- Full README: - Full READTION.md](docs/SAP_INTEGRATION.md)
- Frontend Guide: [frontend/README.md](frontend/README.md)

## ✅ What## ✅ What## ✅ What## ✅ What## ✅ What## ✅ What## backend with REST endpoints
- ✅ PostgreSQL - ✅ PostgreSQL - ✅ PostgreS R-al-- ✅ PostgreSQL - ✅ PostgreSQL - ✅ det- �ion
- ✅ Interactive d- ✅ rd
- ✅ Responsive design

## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## 🎨 UI ## rog## �nd## 🎨 UI ##tus badges
- Message dialogs

---

**Status**: ✅ Fully operational

**Last Updated**: 2024-11-28
