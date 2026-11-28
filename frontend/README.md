# FinGuard AI - SAP UI5 Frontend

## Overview

SAP Fiori-compliant user interface for fraud investigation built with OpenUI5.

## Features

✅ **Fiori 3.0 Design**
- SAP Horizon theme
- Responsive layout (desktop, tablet, mobile)
- Semantic colors for risk levels
- Consistent spacing and typography

✅ **Core Views**
- **Home Dashboard** - KPIs and case overview
- **New Assessment** - Create fraud investigation
- **Case Detail** - View investigation results (future)

✅ **Components**
- Dynamic tables with sorting/filtering
- Interactive forms with validation
- Progress indicators for risk scores
- Status badges for case states
- Real-time API integration

## Tech Stack

| Technology | Version | Purpose |
|-----------|---------|---------|
| OpenUI5 | 1.120+ | UI framework |
| Fiori | 3.0 | Design system |
| Theme | SAP Horizon | Visual style |
| Data Binding | Two-way | Reactive UI |

## Project Structure

```
frontend/webapp/
├── controller/              # MVC Controllers
│   ├── App.controller.js
│   ├── Home.controller.js
│   └── Assessment.controller.js
├── view/                    # XML Views
│   ├── App.view.xml
│   ├── Home.view.xml
│   └── Assessment.view.xml
├── model/                   # Data Models
│   ├── models.js           # Device model
│   └── formatter.js        # Value formatters
├── css/
│   └── style.css           # Custom styles
├── manifest.json           # App descriptor
├── Component.js            # App component
└── index.html              # Entry point
```

## Run Locally

### Option 1: Python HTTP Server (Simple)

```bash
cd frontend/webapp
python3 -m http.server 3000
```

Open: http://localhost:3000

### Option 2: UI5 Tooling (Development)

```bash
# Install UI5 tooling
npm install -g @ui5/cli

# Serve app
cd frontend
ui5 serve --port 3000
```

### Option 3: SAP BAS or WebIDE (Enterprise)

Import the `frontend/` folder into SAP Business Application Studio.

## Configuration

### API Endpoint

Default: `http://localhost:8000/api/v1/`

To change, edit `manifest.json`:

```json
"dataSources": {
  "finguardAPI": {
    "uri": "https://your-api.com/api/v1/"
  }
}
```

### Theme

Change theme in `index.html`:

```html
data-sap-ui-theme="sap_horizon"
<!-- Options: sap_horizon, sap_fiori_3, sap_belize -->
```

## Views

### 1. Home Dashboard

**URL:** `/#/`

**Features:**
- 3 KPI tiles (Open Cases, High Risk, Closed Today)
- Cases table with:
  - Case ID
  - Invoice/Supplier IDs
  - Risk level (color-coded)
  - Status badges
  - Created timestamp
- Click row to view details
- Refresh button

**Data Source:**
- `/api/v1/cases` (GET)
- Falls back to sample data if API unavailable

### 2. Assessment Form

**URL:** `/#/assessment`

**Features:**
- Invoice details form:
  - Invoice ID (required)
  - Supplier ID (required)
  - Invoice Amount
  - PO Amount
  - Bank changed flag
  - Duplicate flag
- Risk analysis results:
  - Risk score (0-100%)
  - Risk level (Low/Medium/High)
  - Fraud signals list
  - Recommendation message
- Run/Clear buttons

**Data Source:**
- `/api/v1/assessments/demo` (POST)

### 3. Case Detail (Future)

**URL:** `/#/cases/{caseId}`

Planned features:
- Investigation timeline
- Agent activity log
- Evidence documents
- Reviewer actions

## Formatters

Custom value formatters in `model/formatter.js`:

```javascript
riskStatusState(sRiskLevel)
// high → Error (red)
// medium → Warning (orange)
// low → Success (green)

caseStatusState(sStatus)
// closed → Success
// investigating → Warning
// open → Information

formatDate(sDate)
// ISO string → locale date/time
```

## Styling

Custom CSS classes in `css/style.css`:

```css
.sapUiLargeText          /* 2rem, light weight */
.sapUiTinyMarginTop      /* 0.5rem top margin */
.highRiskStatus          /* Red, bold */
.mediumRiskStatus        /* Orange, bold */
.lowRiskStatus           /* Green, bold */
```

## API Integration

### Fetch Cases

```javascript
fetch("http://localhost:8000/api/v1/cases")
  .then(res => res.json())
  .then(data => {
    oModel.setProperty("/cases", data);
  });
```

### Run Assessment

```javascript
fetch("http://localhost:8000/api/v1/assessments/demo", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    invoice_amount: 15000,
    purchase_order_amount: 10000,
    bank_account_changed: true,
    duplicate_reference: false
  })
})
.then(res => res.json())
.then(data => {
  // data.risk_level, data.score, data.signals
});
```

## Development Workflow

1. **Start Backend:**
   ```bash
   uvicorn backend.main:app --port 8000
   ```

2. **Start PostgreSQL:**
   ```bash
   docker compose up -d db
   ```

3. **Start Frontend:**
   ```bash
   cd frontend/webapp
   python3 -m http.server 3000
   ```

4. **Open Browser:**
   http://localhost:3000

5. **Make Changes:**
   - Edit XML views or JS controllers
   - Refresh browser (no build step needed)

## Testing

### Manual Testing

1. **Dashboard:**
   - Verify KPI tiles show counts
   - Check cases table loads
   - Click rows (should navigate)

2. **Assessment:**
   - Fill form, click "Run Assessment"
   - Verify results panel appears
   - Check risk score and signals
   - Test "Clear" button

### Sample Test Data

```javascript
// High Risk
{
  invoice_amount: 15000,
  purchase_order_amount: 10000,
  bank_account_changed: true,
  duplicate_reference: false
}
// Expected: 80% risk, 2 signals

// Medium Risk
{
  invoice_amount: 10500,
  purchase_order_amount: 10000,
  bank_account_changed: false,
  duplicate_reference: true
}
// Expected: 40% risk, 1 signal

// Low Risk
{
  invoice_amount: 10000,
  purchase_order_amount: 10000,
  bank_account_changed: false,
  duplicate_reference: false
}
// Expected: 0% risk, 0 signals
```

## Deployment

### SAP BTP Cloud Foundry

Add to `manifest.yml` in project root:

```yaml
applications:
  - name: finguard-ui
    path: frontend
    memory: 256M
    buildpacks:
      - staticfile_buildpack
    env:
      FORCE_HTTPS: true
```

Deploy:
```bash
cf push finguard-ui -f manifest.yml
```

### Static Hosting (Any CDN)

```bash
# Build is not needed - OpenUI5 loads from CDN
# Just upload frontend/webapp/ folder
aws s3 sync frontend/webapp/ s3://your-bucket/ --acl public-read
```

## Troubleshooting

### CORS Errors

If API calls fail with CORS:

**Backend fix (`backend/main.py`):**
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### OpenUI5 Not Loading

Check CDN URL in `index.html`:
```html
src="https://sdk.openui5.org/resources/sap-ui-core.js"
```

Alternative CDN:
```html
src="https://openui5.hana.ondemand.com/resources/sap-ui-core.js"
```

### Data Not Loading

1. Check backend is running: `curl http://localhost:8000/health`
2. Check browser console for errors
3. Verify API URLs in `manifest.json`
4. Test API directly: `curl http://localhost:8000/api/v1/cases`

## Customization

### Add New View

1. Create XML view: `view/MyView.view.xml`
2. Create controller: `controller/MyView.controller.js`
3. Add route in `manifest.json`:
   ```json
   "routes": [
     {
       "name": "MyRoute",
       "pattern": "myview",
       "target": ["TargetMyView"]
     }
   ]
   ```

### Change Colors

Edit `css/style.css`:
```css
.highRiskStatus {
  color: #bb0000; /* SAP Red */
}
```

### Add Field to Form

Edit `view/Assessment.view.xml`:
```xml
<Label text="New Field"/>
<Input value="{/newField}"/>
```

Update controller:
```javascript
oModel.setProperty("/newField", "");
```

## Best Practices

✅ Use semantic colors (Error, Warning, Success)
✅ Follow Fiori guidelines for spacing
✅ Responsive design (test on mobile)
✅ Proper error handling with MessageBox
✅ Busy indicators for async operations
✅ Internationalization (i18n) for text
✅ Accessibility (ARIA labels)

## Resources

- [OpenUI5 Documentation](https://sdk.openui5.org/)
- [Fiori Design Guidelines](https://experience.sap.com/fiori-design/)
- [SAP UI5 Samples](https://sdk.openui5.org/explored.html)
- [Icon Explorer](https://sdk.openui5.org/test-resources/sap/m/demokit/iconExplorer/webapp/index.html)

## Support

For issues or questions:
1. Check browser console for errors
2. Review API logs: `tail -f app.log`
3. See main project README
4. Create GitHub issue

---

**Status:** ✅ Production-ready Fiori UI

**Last Updated:** 2024-11-28
