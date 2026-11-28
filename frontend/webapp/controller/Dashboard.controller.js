sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/ui/model/json/JSONModel",
    "finguard/presenter/DashboardPresenter",
    "finguard/model/CaseModel"
], function (Controller, Fragment, JSONModel, DashboardPresenter, CaseModel) {
    "use strict";

    return Controller.extend("finguard.controller.Dashboard", {
        
        onInit: function () {
            // MVP Pattern: Controller delegates business logic to Presenter
            this._oPresenter = new DashboardPresenter(this.getView(), CaseModel);
            this._oPresenter.onInit();
        },

        /**
         * Handle tile press events - get type from tile ID
         */
        onTilePress: function(oEvent) {
            const sTileId = oEvent.getSource().getId();
            let sTileType = "total";
            
            if (sTileId.includes("open")) {
                sTileType = "open";
            } else if (sTileId.includes("highRisk")) {
                sTileType = "highRisk";
            } else if (sTileId.includes("avgRisk")) {
                sTileType = "investigating";
            }
            
            this._oPresenter.onTilePress(sTileType);
        },

        /**
         * Handle new case button
         */
        onNewCase: function() {
            const that = this;
            
            if (!this._oNewCaseDialog) {
                Fragment.load({
                    name: "finguard.view.NewCaseDialog",
                    controller: this
                }).then(function(oDialog) {
                    that._oNewCaseDialog = oDialog;
                    that.getView().addDependent(oDialog);
                    
                    // Set initial data
                    const oDialogModel = new JSONModel({
                        invoiceId: "",
                        supplierId: "",
                        supplierName: "",
                        invoiceAmount: 0,
                        invoiceDate: new Date()
                    });
                    oDialog.setModel(oDialogModel, "newCase");
                    oDialog.open();
                }).catch(function(err) {
                    // Fallback: show simple input dialog
                    sap.m.MessageBox.show("New Case dialog - Feature coming soon!", {
                        title: "Create Investigation",
                        actions: [sap.m.MessageBox.Action.OK]
                    });
                });
            } else {
                this._oNewCaseDialog.open();
            }
        },

        /**
         * Handle create case from dialog
         */
        onCreateCase: function() {
            const oDialogModel = this._oNewCaseDialog.getModel("newCase");
            const oData = oDialogModel.getData();
            
            this._oPresenter.onCreateInvestigation(oData);
            this._oNewCaseDialog.close();
        },

        /**
         * Handle cancel new case dialog
         */
        onCancelNewCase: function() {
            this._oNewCaseDialog.close();
        },

        /**
         * Handle invoice lookup
         */
        onLookupInvoice: function() {
            const oDialogModel = this._oNewCaseDialog.getModel("newCase");
            const sInvoiceId = oDialogModel.getProperty("/invoiceId");
            
            if (!sInvoiceId) {
                sap.m.MessageToast.show("Please enter an Invoice ID");
                return;
            }
            
            // Show busy indicator
            this.getView().setBusy(true);
            
            // Call lookup API
            fetch(`/api/v1/lookupInvoice/${sInvoiceId}`)
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`Invoice ${sInvoiceId} not found`);
                    }
                    return response.json();
                })
                .then(data => {
                    // Auto-fill the form
                    oDialogModel.setData(data);
                    sap.m.MessageToast.show("Invoice details loaded successfully");
                })
                .catch(error => {
                    sap.m.MessageBox.error(error.message + "\n\nTry: INV-50001 to INV-50005");
                })
                .finally(() => {
                    this.getView().setBusy(false);
                });
        },

        /**
         * Handle refresh button
         */
        onRefresh: function() {
            this._oPresenter.onInit(); // Reload data
        },

        /**
         * Handle case selection
         */
        onCaseSelect: function(oEvent) {
            const oItem = oEvent.getParameter("listItem");
            const oCase = oItem.getBindingContext("dashboard").getObject();
            this._oPresenter.onCaseSelect(oCase);
        },

        /**
         * Handle view case details
         */
        onViewCase: function(oEvent) {
            const oContext = oEvent.getSource().getBindingContext("dashboard");
            const oCase = oContext.getObject();
            sap.m.MessageToast.show("View case: " + oCase.caseNumber);
            // TODO: Navigate to case detail view
        },

        /**
         * Handle run assessment
         */
        onAssess: function(oEvent) {
            const oContext = oEvent.getSource().getBindingContext("dashboard");
            const oCase = oContext.getObject();
            this._oPresenter.onRunAssessment(oCase.ID, "full");
        },

        /**
         * Formatter for risk level state
         */
        formatRiskState: function(sRiskLevel) {
            const mStates = {
                "high": "Error",
                "medium": "Warning",
                "low": "Success",
                "unknown": "None"
            };
            return mStates[sRiskLevel] || "None";
        },

        /**
         * Formatter for status state
         */
        formatStatusState: function(sStatus) {
            const mStates = {
                "open": "Warning",
                "investigating": "Information",
                "approved": "Success",
                "rejected": "Error",
                "closed": "None"
            };
            return mStates[sStatus] || "None";
        }
    });
});
