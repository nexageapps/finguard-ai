# SAP UI5 & Fiori Design Skill

## Overview
Expert knowledge in SAP UI5 framework and Fiori design principles for building enterprise-grade applications.

## Core Principles

### Fiori Design Guidelines
1. **Role-Based** - Tailored to user roles (Reviewer, Investigator, Admin)
2. **Responsive** - Works on desktop, tablet, mobile
3. **Simple** - Focus on essential tasks
4. **Coherent** - Consistent across all screens
5. **Delightful** - Smooth interactions and transitions

### SAP Fiori 3.0 Specifications

#### Layout & Spacing
- **Page padding**: 1rem (16px) on all sides
- **Card spacing**: 1rem between cards
- **Section margins**: 2rem vertical spacing
- **Form spacing**: 0.5rem between fields

#### Typography
- **Title (H2)**: 1.375rem (22px), weight 400
- **Section Header (H3)**: 1.125rem (18px), weight 400
- **Body**: 0.875rem (14px), weight 400
- **Labels**: 0.875rem (14px), weight 400

#### Color Palette (SAP Horizon Theme)
- **Primary Blue**: #0070f2
- **Success Green**: #107e3e
- **Warning Orange**: #e9730c
- **Error Red**: #bb0000
- **Neutral Gray**: #6a6d70
- **Background**: #f5f6f7
- **Card Background**: #ffffff

## UI5 Components

### Tiles (GenericTile)
```javascript
new sap.m.GenericTile({
    header: "Title",
    subheader: "Subtitle",
    frameType: "TwoByOne",  // Standard tile size
    press: function() { },
    tileContent: [
        new sap.m.TileContent({
            unit: "Cases",
            footer: "Active",
            content: new sap.m.NumericContent({
                value: 42,
                scale: "",
                indicator: "Up",
                valueColor: "Good"
            })
        })
    ]
})
```

### Cards (sap.f.Card)
```javascript
new sap.f.Card({
    width: "22rem",  // 352px - Fiori standard
    class: "sapUiTinyMargin",
    header: new sap.f.cards.Header({
        title: "KPI Title",
        subtitle: "Description",
        statusText: "Value",
        statusColor: "Good"
    }),
    content: [
        new sap.f.cards.NumericHeader({
            number: "42",
            scale: "M",
            trend: "Up",
            state: "Good"
        })
    ]
})
```

### Object Page Layout
```javascript
new sap.uxap.ObjectPageLayout({
    headerTitle: new sap.uxap.ObjectPageDynamicHeaderTitle({
        expandedHeading: [ /* Title */ ],
        snappedHeading: [ /* Compact title */ ],
        actions: [ /* Buttons */ ]
    }),
    headerContent: [ /* KPI tiles */ ],
    sections: [
        new sap.uxap.ObjectPageSection({
            title: "Section Title",
            subSections: [ /* Content */ ]
        })
    ]
})
```

## Best Practices

### 1. Semantic Colors
- Use `state` property: "Success", "Warning", "Error", "Information", "None"
- Don't use custom colors - rely on theme

### 2. Icons
- Use SAP icon font: `sap-icon://icon-name`
- Common icons:
  - `sap-icon://warning` - Alerts
  - `sap-icon://decline` - Errors
  - `sap-icon://accept` - Success
  - `sap-icon://information` - Info
  - `sap-icon://shield` - Security

### 3. Responsive Behavior
```javascript
// Use responsive containers
new sap.ui.layout.cssgrid.CSSGrid({
    gridTemplateColumns: "repeat(auto-fit, minmax(22rem, 1fr))",
    gridGap: "1rem",
    items: [ /* Cards */ ]
})
```

### 4. Data Binding
```javascript
// Always use data binding
var oModel = new sap.ui.model.json.JSONModel(data);
oView.setModel(oModel);

// Bind properties
new sap.m.Text({
    text: "{/path/to/property}"
})

// Use formatters
text: {
    path: "/value",
    formatter: function(val) {
        return val + " Units";
    }
}
```

### 5. Navigation
```javascript
// Use routing for SPA behavior
"routing": {
    "routes": [
        {
            "name": "detail",
            "pattern": "detail/{id}",
            "target": "detail"
        }
    ]
}

// Navigate
this.getRouter().navTo("detail", { id: "123" });
```

## Common Patterns

### KPI Tiles Section
```javascript
new sap.f.GridContainer({
    snapToRow: true,
    items: [
        // 3-4 tiles max per row
        createKPITile("Open Cases", "42", "Good"),
        createKPITile("High Risk", "7", "Error"),
        createKPITile("Closed", "35", "Neutral")
    ]
})
```

### Form Layout
```javascript
new sap.ui.layout.form.Form({
    layout: new sap.ui.layout.form.ResponsiveGridLayout({
        labelSpanXL: 4,
        labelSpanL: 3,
        labelSpanM: 12,
        emptySpanXL: 0,
        emptySpanL: 0,
        columnsXL: 2,
        columnsL: 2,
        columnsM: 1
    }),
    formContainers: [
        new sap.ui.layout.form.FormContainer({
            formElements: [
                new sap.ui.layout.form.FormElement({
                    label: "Invoice ID",
                    fields: [ new sap.m.Input() ]
                })
            ]
        })
    ]
})
```

### Table with Actions
```javascript
new sap.m.Table({
    mode: "SingleSelectMaster",
    columns: [ /* ... */ ],
    items: {
        path: "/items",
        template: new sap.m.ColumnListItem({
            type: "Active",
            press: function(oEvent) {
                // Navigate to detail
            }
        })
    }
})
```

## Dos and Don'ts

### ✅ DO
- Use standard SAP controls
- Follow spacing guidelines
- Use semantic states
- Implement responsive design
- Use data binding
- Add loading indicators
- Handle errors gracefully
- Use message toast/box for feedback

### ❌ DON'T
- Create custom styled controls
- Use inline styles
- Hardcode colors
- Use alert() for messages
- Block UI without busy indicator
- Use jQuery/DOM manipulation
- Mix UI5 with other frameworks
- Ignore mobile users

## Resources
- SAP Fiori Design Guidelines: https://experience.sap.com/fiori-design/
- UI5 SDK: https://sdk.openui5.org/
- Icon Explorer: https://sdk.openui5.org/test-resources/sap/m/demokit/iconExplorer/
