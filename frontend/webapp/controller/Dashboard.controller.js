sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "finguard/presenter/DashboardPresenter",
    "finguard/model/CaseModel"
], function (Controller, Fragment, JSONModel, MessageBox, MessageToast, DashboardPresenter, CaseModel) {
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
                    MessageBox.show("New Case dialog - Feature coming soon!", {
                        title: "Create Investigation",
                        actions: [MessageBox.Action.OK]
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
                MessageToast.show("Please enter an Invoice ID");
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
                    MessageToast.show("Invoice details loaded successfully");
                })
                .catch(error => {
                    MessageBox.error(error.message + "\n\nTry: INV-50001 to INV-50005");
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
                MessageToast.show("No case data available");
                return;
            }
            
            const oCase = oContext.getObject();
            
            // Create dialog if it doesn't exist
            if (!this._oCaseDetailDialog) {
                sap.ui.core.Fragment.load({
                    name: "finguard.view.CaseDetailDialog",
                    controller: this
                }).then(function(oDialog) {
                    this._oCaseDetailDialog = oDialog;
                    this.getView().addDependent(oDialog);
                    this._showCaseDetail(oCase);
                }.bind(this)).catch(function() {
                    // Fallback: create inline dialog
                    this._createInlineDialog(oCase);
                }.bind(this));
            } else {
                this._showCaseDetail(oCase);
            }
        },
        
        /**
         * Show case detail dialog
         * @private
         */
        _showCaseDetail: function(oCase) {
            // Format the data for display
            const oDisplayData = {
                ...oCase,
                invoiceAmountFormatted: `${oCase.currency} ${parseFloat(oCase.invoiceAmount).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`,
                invoiceDateFormatted: new Date(oCase.invoiceDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
                createdAtFormatted: new Date(oCase.createdAt).toLocaleString('en-US'),
                riskScoreFormatted: `${oCase.riskScore}/100`,
                riskStateColor: this._getRiskColor(oCase.riskLevel),
                statusStateColor: this._getStatusColor(oCase.status)
            };
            
            const oModel = new sap.ui.model.json.JSONModel(oDisplayData);
            this._oCaseDetailDialog.setModel(oModel, "case");
            this._oCaseDetailDialog.open();
        },
        
        /**
         * Create inline dialog as fallback
         * @private
         */
        _createInlineDialog: function(oCase) {
            this._oCaseDetailDialog = new sap.m.Dialog({
                title: "Case Details: " + oCase.caseNumber,
                contentWidth: "650px",
                contentHeight: "500px",
                resizable: true,
                draggable: true,
                content: [
                    new sap.m.VBox({
                        items: [
                            new sap.m.Title({ 
                                text: "Case Information",
                                level: "H2",
                                class: "sapUiSmallMarginBottom"
                            }),
                            new sap.ui.layout.Grid({
                                defaultSpan: "XL6 L6 M12 S12",
                                content: [
                                    new sap.m.VBox({
                                        items: [
                                            new sap.m.Label({ text: "Case Number", design: "Bold" }),
                                            new sap.m.Text({ text: oCase.caseNumber }),
                                            new sap.m.Label({ text: "Invoice ID", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ text: oCase.invoiceId }),
                                            new sap.m.Label({ text: "Supplier", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ text: oCase.supplierName }),
                                            new sap.m.Text({ text: "ID: " + oCase.supplierId }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Label({ text: "Amount", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.ObjectNumber({ 
                                                number: parseFloat(oCase.invoiceAmount).toFixed(2),
                                                unit: oCase.currency,
                                                state: "Information"
                                            })
                                        ]
                                    }),
                                    new sap.m.VBox({
                                        items: [
                                            new sap.m.Label({ text: "Risk Level", design: "Bold" }),
                                            new sap.m.ObjectStatus({
                                                text: oCase.riskLevel.toUpperCase(),
                                                state: this.formatRiskState(oCase.riskLevel)
                                            }),
                                            new sap.m.Label({ text: "Risk Score", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ text: oCase.riskScore + "/100" }),
                                            new sap.m.Label({ text: "Status", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.ObjectStatus({
                                                text: oCase.status.toUpperCase(),
                                                state: this.formatStatusState(oCase.status)
                                            }),
                                            new sap.m.Label({ text: "Priority", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ text: oCase.priority.toUpperCase() }),
                                            new sap.m.Label({ text: "Created", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ 
                                                text: new Date(oCase.createdAt).toLocaleString()
                                            })
                                        ]
                                    })
                                ]
                            }),
                            new sap.m.Title({ 
                                text: "Investigation Details",
                                level: "H2",
                                class: "sapUiMediumMarginTop sapUiSmallMarginBottom"
                            }),
                            new sap.m.MessageStrip({
                                text: "AI-powered investigation will analyze this case for fraud patterns, vendor verification, and risk assessment.",
                                type: "Information",
                                showIcon: true
                            })
                        ]
                    }).addStyleClass("sapUiSmallMargin")
                ],
                buttons: [
                    new sap.m.Button({
                        text: "Run Assessment",
                        type: "Emphasized",
                        icon: "sap-icon://begin",
                        press: function() {
                            this._oCaseDetailDialog.close();
                            this._runAssessment(oCase.ID, oCase.caseNumber);
                        }.bind(this)
                    }),
                    new sap.m.Button({
                        text: "Close",
                        press: function() {
                            this._oCaseDetailDialog.close();
                        }.bind(this)
                    })
                ],
                afterClose: function() {
                    // Don't destroy, reuse for performance
                }
            });
            
            this.getView().addDependent(this._oCaseDetailDialog);
            this._oCaseDetailDialog.open();
        },
        
        /**
         * Get risk color
         * @private
         */
        _getRiskColor: function(sRiskLevel) {
            const colors = {
                "high": "#BB0000",
                "medium": "#F0AB00",
                "low": "#107E3E",
                "unknown": "#6A6D70"
            };
            return colors[sRiskLevel] || colors.unknown;
        },
        
        /**
         * Get status color
         * @private
         */
        _getStatusColor: function(sStatus) {
            const colors = {
                "open": "#F0AB00",
                "investigating": "#0070F2",
                "approved": "#107E3E",
                "rejected": "#BB0000",
                "closed": "#6A6D70"
            };
            return colors[sStatus] || colors.closed;
        },

        /**
         * Handle run assessment
         */
        onAssess: function(oEvent) {
            console.log("onAssess called");
            const oContext = oEvent.getSource().getBindingContext("dashboard");
            if (!oContext) {
                MessageToast.show("No case data available");
                return;
            }
            
            const oCase = oContext.getObject();
            console.log("Case data:", oCase);
            
            MessageBox.confirm(
                "Run fraud assessment on case " + oCase.caseNumber + "?\n\nThis will trigger the AI investigation workflow.",
                {
                    title: "Confirm Assessment",
                    actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                    emphasizedAction: MessageBox.Action.YES,
                    onClose: function(oAction) {
                        console.log("User action:", oAction);
                        if (oAction === MessageBox.Action.YES) {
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
            console.log("Running assessment for case:", sCaseId);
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
            .then(response => {
                console.log("Assessment response:", response);
                return response.json();
            })
            .then(data => {
                console.log("Assessment data:", data);
                
                // Show initial message
                MessageToast.show("Assessment started - AI agents analyzing...");
                
                // Poll for completion after 3 seconds
                setTimeout(() => {
                    this._checkAssessmentCompletion(data.ID, sCaseName);
                }, 3000);
            })
            .catch(error => {
                console.error("Assessment error:", error);
                MessageBox.error("Failed to start assessment: " + error.message);
                this.getView().setBusy(false);
            });
        },
        
        /**
         * Check if assessment completed
         * @private
         */
        _checkAssessmentCompletion: function(sAssessmentId, sCaseName) {
            fetch('/api/v1/Assessments/' + sAssessmentId)
                .then(response => response.json())
                .then(data => {
                    if (data.status === 'completed') {
                        this.getView().setBusy(false);
                        
                        // Parse findings
                        const findings = typeof data.findings === 'string' 
                            ? JSON.parse(data.findings) 
                            : data.findings;
                        
                        // Show results dialog
                        MessageBox.information(
                            "Assessment Complete!\n\n" +
                            "Case: " + sCaseName + "\n" +
                            "ML Score: " + findings.fraudDetection.mlScore.toFixed(1) + "/100\n" +
                            "Confidence: " + (findings.fraudDetection.confidence * 100).toFixed(0) + "%\n\n" +
                            "Recommendation: " + data.recommendation,
                            {
                                title: "AI Assessment Results",
                                onClose: () => {
                                    // Refresh cases
                                    this._oPresenter.onInit();
                                }
                            }
                        );
                    } else {
                        // Still running, check again
                        setTimeout(() => {
                            this._checkAssessmentCompletion(sAssessmentId, sCaseName);
                        }, 1000);
                    }
                })
                .catch(error => {
                    console.error("Error checking assessment:", error);
                    this.getView().setBusy(false);
                    MessageBox.error("Failed to get assessment results");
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
