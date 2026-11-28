sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "com/intwise/finguard/model/formatter"
], function (Controller, JSONModel, MessageBox, formatter) {
    "use strict";

    return Controller.extend("com.intwise.finguard.controller.Assessment", {
        formatter: formatter,

        onInit: function () {
            // Initialize assessment model
            const oAssessmentModel = new JSONModel({
                invoiceId: "",
                supplierId: "",
                invoiceAmount: 0,
                poAmount: 0,
                bankAccountChanged: false,
                duplicateReference: false,
                hasResults: false,
                riskScore: 0,
                riskLevel: "",
                signals: [],
                recommendation: ""
            });
            this.getView().setModel(oAssessmentModel);
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteHome");
        },

        onRunAssessment: function () {
            const oModel = this.getView().getModel();
            const oData = oModel.getData();

            // Validate required fields
            if (!oData.invoiceId || !oData.supplierId) {
                MessageBox.error("Please fill in all required fields");
                return;
            }

            // Show busy indicator
            this.getView().setBusy(true);

            // Prepare request payload
            const payload = {
                invoice_amount: parseFloat(oData.invoiceAmount) || 10000,
                purchase_order_amount: parseFloat(oData.poAmount) || 10000,
                bank_account_changed: oData.bankAccountChanged,
                duplicate_reference: oData.duplicateReference
            };

            // Call assessment API
            fetch("http://localhost:8000/api/v1/assessments/demo", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            })
            .then(response => response.json())
            .then(data => {
                this.getView().setBusy(false);
                
                // Update model with results
                oModel.setProperty("/hasResults", true);
                oModel.setProperty("/riskScore", data.score);
                oModel.setProperty("/riskLevel", data.risk_level);
                oModel.setProperty("/signals", data.signals || []);
                oModel.setProperty("/recommendation", data.recommendation);

                MessageBox.success("Assessment completed successfully");
            })
            .catch(error => {
                this.getView().setBusy(false);
                console.error("Assessment error:", error);
                MessageBox.error("Failed to run assessment: " + error.message);
            });
        },

        onClear: function () {
            const oModel = this.getView().getModel();
            oModel.setProperty("/invoiceId", "");
            oModel.setProperty("/supplierId", "");
            oModel.setProperty("/invoiceAmount", 0);
            oModel.setProperty("/poAmount", 0);
            oModel.setProperty("/bankAccountChanged", false);
            oModel.setProperty("/duplicateReference", false);
            oModel.setProperty("/hasResults", false);
            oModel.setProperty("/riskScore", 0);
            oModel.setProperty("/riskLevel", "");
            oModel.setProperty("/signals", []);
            oModel.setProperty("/recommendation", "");
        }
    });
});
