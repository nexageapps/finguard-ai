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
            if (!oContext) {
                sap.m.MessageToast.show("No case data available");
                return;
            }
            
            const oCase = oContext.getObject();
            
            // Show detailed dialog with case information
            if (!this._oCaseDetailDialog) {
                this._oCaseDetailDialog = new sap.m.Dialog({
                    title: "Case Details: {caseNumber}",
                    contentWidth: "700px",
                    contentHeight: "600px",
                    resizable: true,
                    draggable: true,
                    content: [
                        new sap.ui.layout.form.SimpleForm({
                            editable: false,
                            layout: "ResponsiveGridLayout",
                            content: [
                                new sap.m.Label({ text: "Case Number" }),
                                new sap.m.Text({ text: "{caseNumber}" }),
                                
                                new sap.m.Label({ text: "Invoice ID" }),
                                new sap.m.Text({ text: "{invoiceId}" }),
                                
                                new sap.m.Label({ text: "Supplier" }),
                                new sap.m.Text({ text: "{supplierName} ({supplierId})" }),
                                
                                new sap.m.Label({ text: "Amount" }),
                                new sap.m.ObjectNumber({ 
                                    number: "{invoiceAmount}", 
                                    unit: "{currency}",
                                    state: "Information"
                                }),
                                
                                new sap.m.Label({ text: "Invoice Date" }),
                                new sap.m.Text({ text: "{invoiceDate}" }),
                                
                                new sap.m.Label({ text: "Risk Level" }),
                                new sap.m.ObjectStatus({
                                    text: "{riskLevel}",
                                    state: {
                                        path: 'riskLevel',
                                        formatter: this.formatRiskState.bind(this)
                                    }
                                }),
                                
                                new sap.m.Label({ text: "Risk Score" }),
                                new sap.m.Text({ text: "{riskScore}/100" }),
                                
                                new sap.m.Label({ text: "Status" }),
                                new sap.m.ObjectStatus({
                                    text: "{status}",
                                    state: {
                                        path: 'status',
                                        formatter: this.formatStatusState.bind(this)
                                    }
                                }),
                                
                                new sap.m.Label({ text: "Priority" }),
                                new sap.m.Text({ text: "{priority}" }),
                                
                                new sap.m.Label({ text: "Created" }),
                                new sap.m.Text({ text: "{createdAt}" })
                            ]
                        }),
                        
                        new sap.m.IconTabBar({
                            items: [
                                new sap.m.IconTabFilter({
                                    text: "Risk Signals",
                                    key: "signals",
                                    icon: "sap-icon://warning",
                                    content: [
                                        new sap.m.Text({ 
                                            text: "Risk signals will be loaded here from the API"
                                        })
                                    ]
                                }),
                                new sap.m.IconTabFilter({
                                    text: "Documents",
                                    key: "documents",
                                    icon: "sap-icon://document",
                                    content: [
                                        new sap.m.Text({ 
                                            text: "Documents will be loaded here"
                                        })
                                    ]
                                }),
                                new sap.m.IconTabFilter({
                                    text: "Audit Trail",
                                    key: "audit",
                                    icon: "sap-icon://history",
                                    content: [
                                        new sap.m.Text({ 
                                            text: "Audit trail will be loaded here"
                                        })
                                    ]
                                })
                            ]
                        })
                    ],
                    buttons: [
                        new sap.m.Button({
                            text: "Run Assessment",
                            type: "Emphasized",
                            icon: "sap-icon://begin",
                            press: function() {
                                const oCaseData = this._oCaseDetailDialog.getModel().getData();
                                this._oCaseDetailDialog.close();
                                this.onAssessFromDialog(oCaseData.ID);
                            }.bind(this)
                        }),
                        new sap.m.Button({
                            text: "Close",
                            press: function() {
                                this._oCaseDetailDialog.close();
                            }.bind(this)
                        })
                    ]
                });
                this.getView().addDependent(this._oCaseDetailDialog);
            }
            
            // Set the case data to the dialog
            const oCaseModel = new sap.ui.model.json.JSONModel(oCase);
            this._oCaseDetailDialog.setModel(oCaseModel);
            this._oCaseDetailDialog.open();
        },

        /**
         * Handle run assessment
         */
        onAssess: function(oEvent) {
            const oContext = oEvent.getSource().getBindingContext("dashboard");
            if (!oContext) {
                sap.m.MessageToast.show("No case data available");
                return;
            }
            
            const oCase = oContext.getObject();
            
            sap.m.MessageBox.confirm(
                `Run fraud assessment on case ${oCase.caseNumber}?\n\nThis will trigger the AI investigation workflow.`,
                {
                    title: "Confirm Assessment",
                    actions: [sap.m.MessageBox.Action.YES, sap.m.MessageBox.Action.NO],
                    emphasizedAction: sap.m.MessageBox.Action.YES,
                    onClose: function(oAction) {
                        if (oAction === sap.m.MessageBox.Action.YES) {
                            this._runAssessment(oCase.ID, oCase.caseNumber);
                        }
                    }.bind(this)
                }
            );
        },
        
        /**
         * Run assessment from dialog
         */
        onAssessFromDialog: function(sCaseId) {
            this._runAssessment(sCaseId, "this case");
        },
        
        /**
         * Execute assessment
         * @private
         */
        _runAssessment: function(sCaseId, sCaseName) {
            this.getView().setBusy(true);
            
            fetch('/api/v1/runAssessment', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    caseId: sCaseId,
                    assessmentType: 'full'
                })
            })
            .then(response => response.json())
            .then(data => {
                sap.m.MessageBox.success(
                    `Assessment started for ${sCaseName}.\n\nThe AI agents are now investigating this case.`,
                    {
                        title: "Assessment Running",
                        onClose: function() {
                            // Refresh the cases
                            this._oPresenter.onInit();
                        }.bind(this)
                    }
                );
            })
            .catch(error => {
                sap.m.MessageBox.error("Failed to start assessment: " + error.message);
            })
            .finally(() => {
                this.getView().setBusy(false);
            });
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
