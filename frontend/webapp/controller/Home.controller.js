sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "com/intwise/finguard/model/formatter"
], function (Controller, JSONModel, formatter) {
    "use strict";

    return Controller.extend("com.intwise.finguard.controller.Home", {
        formatter: formatter,

        onInit: function () {
            // Initialize local model for stats
            const oStatsModel = new JSONModel({
                stats: {
                    openCases: 0,
                    highRiskCases: 0,
                    closedToday: 0
                },
                cases: []
            });
            this.getView().setModel(oStatsModel);

            // Load initial data
            this._loadCases();
        },

        _loadCases: function () {
            const oModel = this.getView().getModel();
            
            // Call backend API
            fetch("http://localhost:8000/api/v1/cases")
                .then(response => response.json())
                .then(data => {
                    oModel.setProperty("/cases", data);
                    this._updateStats(data);
                })
                .catch(error => {
                    console.error("Error loading cases:", error);
                    // Load sample data for demo
                    this._loadSampleData();
                });
        },

        _loadSampleData: function () {
            const oModel = this.getView().getModel();
            const sampleCases = [
                {
                    id: "CASE-2024-001",
                    invoice_id: "INV-5100000123",
                    supplier_id: "SUP-1000456",
                    risk_level: "high",
                    status: "investigating",
                    created_at: new Date().toISOString()
                },
                {
                    id: "CASE-2024-002",
                    invoice_id: "INV-5100000124",
                    supplier_id: "SUP-1000457",
                    risk_level: "medium",
                    status: "open",
                    created_at: new Date(Date.now() - 86400000).toISOString()
                },
                {
                    id: "CASE-2024-003",
                    invoice_id: "INV-5100000125",
                    supplier_id: "SUP-1000458",
                    risk_level: "low",
                    status: "closed",
                    created_at: new Date(Date.now() - 172800000).toISOString()
                }
            ];
            
            oModel.setProperty("/cases", sampleCases);
            this._updateStats(sampleCases);
        },

        _updateStats: function (cases) {
            const oModel = this.getView().getModel();
            const stats = {
                openCases: cases.filter(c => c.status !== "closed").length,
                highRiskCases: cases.filter(c => c.risk_level === "high").length,
                closedToday: cases.filter(c => {
                    const today = new Date().toDateString();
                    return c.status === "closed" && 
                           new Date(c.created_at).toDateString() === today;
                }).length
            };
            oModel.setProperty("/stats", stats);
        },

        onNewAssessment: function () {
            this.getOwnerComponent().getRouter().navTo("Assessment");
        },

        onCaseSelect: function (oEvent) {
            const oItem = oEvent.getParameter("listItem");
            const oContext = oItem.getBindingContext();
            const sCaseId = oContext.getProperty("id");
            
            this.getOwnerComponent().getRouter().navTo("CaseDetail", {
                caseId: sCaseId
            });
        },

        onViewCase: function (oEvent) {
            const oContext = oEvent.getSource().getBindingContext();
            const sCaseId = oContext.getProperty("id");
            
            this.getOwnerComponent().getRouter().navTo("CaseDetail", {
                caseId: sCaseId
            });
        },

        onRefresh: function () {
            this._loadCases();
        }
    });
});
