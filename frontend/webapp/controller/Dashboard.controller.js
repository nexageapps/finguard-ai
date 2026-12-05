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
            
            // Initialize filter
            const oModel = this.getView().getModel("dashboard");
            if (oModel) {
                oModel.setProperty("/activeFilter", "all");
                oModel.setProperty("/activeFilterText", "All Cases");
                oModel.setProperty("/allCases", []); // Store original unfiltered cases
            }
        },

        /**
         * Filter cases by tile selection
         */
        onFilterByTile: function(sFilterType) {
            const oModel = this.getView().getModel("dashboard");
            oModel.setProperty("/activeFilter", sFilterType);
            this._applyAllFilters(true);
        },

        /**
         * Handle Object Page FilterBar changes (search, status, riskLevel, priority)
         */
        onFilterChange: function(oEvent) {
            const oModel = this.getView().getModel("dashboard");
            if (oEvent && oEvent.getParameter && typeof oEvent.getParameter("newValue") === "string") {
                oModel.setProperty("/filters/search", oEvent.getParameter("newValue"));
            } else if (oEvent && oEvent.getParameter && typeof oEvent.getParameter("query") === "string") {
                oModel.setProperty("/filters/search", oEvent.getParameter("query"));
            }
            this._applyAllFilters(false);
        },

        /**
         * Apply combined tile + Object Page FilterBar filters
         * @private
         */
        _applyAllFilters: function(bShowToast) {
            const oModel = this.getView().getModel("dashboard");
            let aAllCases = oModel.getProperty("/allCases");
            if (!aAllCases || aAllCases.length === 0) {
                aAllCases = oModel.getProperty("/cases") || [];
                oModel.setProperty("/allCases", JSON.parse(JSON.stringify(aAllCases)));
            }

            const sTileFilter = oModel.getProperty("/activeFilter") || "all";
            const oFilters = oModel.getProperty("/filters") || {};
            const sSearch = (oFilters.search || "").trim().toLowerCase();
            const sStatus = oFilters.status || "";
            const sRisk = oFilters.riskLevel || "";
            const sPriority = oFilters.priority || "";
            const avgScore = oModel.getProperty("/statistics/avgRiskScore") || 0;

            const aFiltered = aAllCases.filter(c => {
                if (sTileFilter === "open" && c.status !== "open" && c.status !== "investigating") {
                    return false;
                }
                if (sTileFilter === "high-risk" && c.riskLevel !== "high") {
                    return false;
                }
                if (sTileFilter === "avg") {
                    const score = c.riskScore || 0;
                    if (score < (avgScore - 15) || score > (avgScore + 15)) {
                        return false;
                    }
                }
                if (sStatus && c.status !== sStatus) {
                    return false;
                }
                if (sRisk && c.riskLevel !== sRisk) {
                    return false;
                }
                if (sPriority && c.priority !== sPriority) {
                    return false;
                }
                if (sSearch) {
                    const sHaystack = [
                        c.caseNumber,
                        c.invoiceId,
                        c.supplierId,
                        c.supplierName
                    ].filter(Boolean).join(" ").toLowerCase();
                    if (!sHaystack.includes(sSearch)) {
                        return false;
                    }
                }
                return true;
            });

            const aLabels = [];
            if (sTileFilter === "open") { aLabels.push("Open Cases"); }
            else if (sTileFilter === "high-risk") { aLabels.push("High Risk Cases"); }
            else if (sTileFilter === "avg") { aLabels.push("Near Avg Risk"); }
            if (sSearch) { aLabels.push(`Search: "${oFilters.search.trim()}"`); }
            if (sStatus) { aLabels.push(`Status: ${sStatus}`); }
            if (sRisk) { aLabels.push(`Risk: ${sRisk}`); }
            if (sPriority) { aLabels.push(`Priority: ${sPriority}`); }

            const sFilterText = aLabels.length > 0 ? aLabels.join(" · ") : "All Cases";
            oModel.setProperty("/cases", aFiltered);
            oModel.setProperty("/activeFilterText", sFilterText);

            if (bShowToast) {
                MessageToast.show(`Filtered: ${sFilterText} (${aFiltered.length} cases)`);
            }
        },

        /**
         * Clear active filter
         */
        onClearFilter: function() {
            const oModel = this.getView().getModel("dashboard");
            oModel.setProperty("/activeFilter", "all");
            oModel.setProperty("/filters/search", "");
            oModel.setProperty("/filters/status", "");
            oModel.setProperty("/filters/riskLevel", "");
            oModel.setProperty("/filters/priority", "");
            this._applyAllFilters(true);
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
            fetch('/api/v1/lookupInvoice/' + sInvoiceId)
                .then(response => {
                    if (!response.ok) {
                        throw new Error('Invoice ' + sInvoiceId + ' not found');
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
            if (oItem) {
                const oCase = oItem.getBindingContext("dashboard").getObject();
                this._oPresenter.onCaseSelect(oCase);
            }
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
            const sCaseId = oCase.ID;
            
            // Navigate to case detail page
            this.getOwnerComponent().getRouter().navTo("caseDetail", {
                caseId: sCaseId
            });
        },
        
        /**
         * Navigate to Settings page
         */
        onNavigateToSettings: function() {
            this.getOwnerComponent().getRouter().navTo("settings");
        },

        onRunDemo: function(sDemoType) {
            const demoInvoices = {
                'bank-change': 'INV-50002',  // High risk: Bank account changed
                'po-mismatch': 'INV-50004',  // High risk: PO mismatch + bank change
                'duplicate': 'INV-50003',    // Medium risk: Duplicate reference
                'clean': 'INV-50001'         // Low risk: Clean invoice
            };

            const invoiceId = demoInvoices[sDemoType];
            if (!invoiceId) {
                sap.m.MessageToast.show("Invalid demo type");
                return;
            }

            const demoDescriptions = {
                'bank-change': 'Bank Account Changed - High Risk',
                'po-mismatch': 'PO Amount Mismatch - High Risk',
                'duplicate': 'Duplicate Invoice - Medium Risk',
                'clean': 'Clean Invoice - Low Risk'
            };

            sap.m.MessageBox.information(
                `This will create a demo case for: ${demoDescriptions[sDemoType]}\n\nInvoice: ${invoiceId}`,
                {
                    title: "Run Demo Scenario",
                    actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
                    onClose: (sAction) => {
                        if (sAction === sap.m.MessageBox.Action.OK) {
                            this._createDemoCase(invoiceId, sDemoType);
                        }
                    }
                }
            );
        },

        _createDemoCase: function(invoiceId, demoType) {
            this.getView().setBusy(true);

            // First lookup invoice details
            fetch(`/api/v1/lookupInvoice/${invoiceId}`)
                .then(r => r.json())
                .then(invoiceData => {
                    // Create case with invoice data
                    return fetch('/api/v1/Cases', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            caseNumber: `DEMO-${demoType.toUpperCase()}-${Date.now()}`,
                            invoiceId: invoiceData.invoiceId,
                            supplierId: invoiceData.supplierId,
                            supplierName: invoiceData.supplierName,
                            invoiceAmount: invoiceData.invoiceAmount,
                            currency: 'USD',
                            invoiceDate: invoiceData.invoiceDate,
                            status: 'open',
                            priority: 'high',
                            assignedTo: 'demo-user@finguard.com',
                            riskScore: 0,
                            riskLevel: 'unknown'
                        })
                    });
                })
                .then(r => r.json())
                .then(caseData => {
                    sap.m.MessageToast.show(`Demo case ${caseData.caseNumber} created! Running assessment...`);
                    
                    // Run assessment
                    return fetch('/api/v1/runAssessment', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            caseId: caseData.ID,
                            assessmentType: 'full'
                        })
                    }).then(() => caseData);
                })
                .then(caseData => {
                    // Wait 2 seconds for assessment to complete
                    setTimeout(() => {
                        this.getView().setBusy(false);
                        sap.m.MessageToast.show("Demo assessment complete! Opening case details...");
                        
                        // Navigate to case detail
                        this.getOwnerComponent().getRouter().navTo("caseDetail", {
                            caseId: caseData.ID
                        });
                    }, 2000);
                })
                .catch(err => {
                    this.getView().setBusy(false);
                    sap.m.MessageBox.error("Demo failed: " + err.message);
                });
        },
        
        /**
         * Create case detail dialog
         * @private
         */
        _createCaseDetailDialog: function(oCase) {
            if (this._oCaseDetailDialog) {
                this._oCaseDetailDialog.destroy();
            }
            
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
                ]
            });
            
            this.getView().addDependent(this._oCaseDetailDialog);
            this._oCaseDetailDialog.open();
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
