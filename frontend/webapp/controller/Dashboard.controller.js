sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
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
            this._sActiveFilterKey = "all";
            this._sSearchQuery = "";
        },

        /**
         * Navigate to Admin Settings & Hugging Face Showcase page
         */
        onOpenSettings: function () {
            this.getOwnerComponent().getRouter().navTo("settings");
        },

        /**
         * Handle tile press events - sync segmented filter and apply table filter
         */
        onTilePress: function(oEvent) {
            const sTileId = oEvent.getSource().getId();
            let sFilterKey = "all";

            if (sTileId.includes("open")) {
                sFilterKey = "open";
            } else if (sTileId.includes("highRisk")) {
                sFilterKey = "high";
            } else if (sTileId.includes("avgRisk")) {
                sFilterKey = "investigating";
            }

            this._sActiveFilterKey = sFilterKey;
            const oSeg = this.byId("filterSegmentedBtn");
            if (oSeg) {
                oSeg.setSelectedKey(sFilterKey);
            }
            this._applyTableFilters();
        },

        onFilterSelect: function (oEvent) {
            this._sActiveFilterKey = oEvent.getParameter("item").getKey();
            this._applyTableFilters();
        },

        onSearchCases: function (oEvent) {
            const sQuery = oEvent.getParameter("newValue") !== undefined
                ? oEvent.getParameter("newValue")
                : oEvent.getParameter("query");
            this._sSearchQuery = (sQuery || "").trim();
            this._applyTableFilters();
        },

        onClearFilters: function () {
            this._sActiveFilterKey = "all";
            this._sSearchQuery = "";
            const oSeg = this.byId("filterSegmentedBtn");
            const oSearch = this.byId("caseSearchField");
            if (oSeg) {
                oSeg.setSelectedKey("all");
            }
            if (oSearch) {
                oSearch.setValue("");
            }
            this._applyTableFilters();
        },

        _applyTableFilters: function () {
            const oTable = this.byId("casesTable");
            if (!oTable) {
                return;
            }
            const oBinding = oTable.getBinding("items");
            if (!oBinding) {
                return;
            }

            const aFilters = [];
            if (this._sActiveFilterKey === "high") {
                aFilters.push(new Filter("riskLevel", FilterOperator.EQ, "high"));
            } else if (this._sActiveFilterKey && this._sActiveFilterKey !== "all") {
                aFilters.push(new Filter("status", FilterOperator.EQ, this._sActiveFilterKey));
            }

            if (this._sSearchQuery) {
                aFilters.push(new Filter({
                    filters: [
                        new Filter("caseNumber", FilterOperator.Contains, this._sSearchQuery),
                        new Filter("invoiceId", FilterOperator.Contains, this._sSearchQuery),
                        new Filter("supplierName", FilterOperator.Contains, this._sSearchQuery),
                        new Filter("supplierId", FilterOperator.Contains, this._sSearchQuery)
                    ],
                    and: false
                }));
            }

            oBinding.filter(aFilters);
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
         * Handle view case details - loads signals, vendor profile, and explainability from API
         */
        onViewCase: function(oEvent) {
            const oContext = oEvent.getSource().getBindingContext("dashboard");
            if (!oContext) {
                MessageToast.show("No case data available");
                return;
            }

            const oCase = oContext.getObject();
            this.getView().setBusy(true);

            fetch("/api/v1/Cases/" + encodeURIComponent(oCase.ID))
                .then(response => {
                    if (!response.ok) {
                        throw new Error("Failed to load case details");
                    }
                    return response.json();
                })
                .then(fullCase => {
                    this._openExplainabilityDialog(
                        "Case Investigation Details: " + fullCase.caseNumber,
                        fullCase,
                        fullCase.explainability,
                        false
                    );
                })
                .catch(() => {
                    this._openExplainabilityDialog(
                        "Case Investigation Details: " + oCase.caseNumber,
                        oCase,
                        null,
                        false
                    );
                })
                .finally(() => {
                    this.getView().setBusy(false);
                });
        },

        /**
         * Reusable Explainability Dialog for both Case Details and AI Assessment Results
         * @private
         */
        _openExplainabilityDialog: function(sTitle, oCase, oFindings, bRefreshOnClose) {
            if (this._oExplainDialog) {
                this._oExplainDialog.destroy();
                this._oExplainDialog = null;
            }

            const findings = oFindings || {};
            const summary = findings.summary || {};
            const fraudDet = findings.fraudDetection || {};
            const vendorVer = findings.vendorVerification || {};
            const intel = findings.intelligenceSearch || {};
            const signals = fraudDet.patterns || oCase.signals || [];
            const matches = intel.matches || [];
            const trace = findings.agentTrace || [];

            const iFinalScore = summary.finalScore ?? oCase.riskScore ?? 0;
            const iRuleScore = summary.ruleScore ?? fraudDet.ruleScore ?? oCase.riskScore ?? 0;
            const iMlScore = summary.mlScore ?? fraudDet.mlScore ?? iFinalScore;
            const sConfidence = summary.confidence !== undefined
                ? (summary.confidence * 100).toFixed(0) + "%"
                : (fraudDet.confidence !== undefined ? (fraudDet.confidence * 100).toFixed(0) + "%" : "N/A");
            const sRiskLevel = (summary.riskLevel || oCase.riskLevel || "unknown").toUpperCase();
            const sBackend = summary.backend || fraudDet.backend || "rule-engine";
            const sModel = summary.model || fraudDet.model || "deterministic-rules";
            const sReasoning = findings.reasoning ||
                "Deterministic score computed from invoice, PO, and vendor master signals. Run Assessment to execute the full multi-agent workflow.";
            const sRecommendation = findings.recommendation ||
                (iFinalScore >= 40 ? "REVIEW - Manual investigation required" : "APPROVE - Standard controls");
            const sDecisionBoundary = summary.decisionBoundary ||
                "Triage assistance only. A qualified human reviewer must determine the outcome.";

            const aSignalItems = signals.length > 0
                ? signals.map(sig => new sap.m.ColumnListItem({
                    cells: [
                        new sap.m.ObjectIdentifier({
                            title: sig.code || sig.signalCode || "SIGNAL",
                            text: sig.source || "rule-engine"
                        }),
                        new sap.m.ObjectStatus({
                            text: (sig.severity || "medium").toUpperCase(),
                            state: this.formatRiskState(sig.severity || "medium")
                        }),
                        new sap.m.Text({ text: sig.explanation || sig.description || "" })
                    ]
                }))
                : [
                    new sap.m.ColumnListItem({
                        cells: [
                            new sap.m.Text({ text: "NONE" }),
                            new sap.m.ObjectStatus({ text: "LOW", state: "Success" }),
                            new sap.m.Text({ text: "No fraud signals triggered." })
                        ]
                    })
                ];

            const oSignalsTable = new sap.m.Table({
                inset: false,
                columns: [
                    new sap.m.Column({ header: new sap.m.Text({ text: "Signal / Source" }), width: "14em" }),
                    new sap.m.Column({ header: new sap.m.Text({ text: "Severity" }), width: "7em" }),
                    new sap.m.Column({ header: new sap.m.Text({ text: "Why It Fired (Evidence)" }) })
                ],
                items: aSignalItems
            });

            const aIntelText = matches.length > 0
                ? matches.map(m => "• [" + m.publisher + "] " + m.title + " (" + (Number(m.similarity || 0) * 100).toFixed(0) + "% match) — " + m.summary)
                : ["• No external fraud advisory patterns matched above similarity threshold."];

            const aTraceText = trace.length > 0
                ? trace.map(t => "• [" + (t.agent || "agent").toUpperCase() + "] " + (t.action || "") + ": " + (t.details || ""))
                : ["• Click 'Run Assessment' to capture the step-by-step Document → Vendor / Detect / Intel → Risk agent trace."];

            const aCues = (fraudDet.matchedCues && fraudDet.matchedCues.length > 0)
                ? fraudDet.matchedCues.join(", ")
                : "None";

            this._oExplainDialog = new sap.m.Dialog({
                title: sTitle,
                contentWidth: "780px",
                contentHeight: "620px",
                resizable: true,
                draggable: true,
                content: [
                    new sap.m.VBox({
                        items: [
                            new sap.m.MessageStrip({
                                text: sDecisionBoundary,
                                type: iFinalScore >= 40 ? "Warning" : "Information",
                                showIcon: true
                            }).addStyleClass("sapUiSmallMarginBottom"),

                            new sap.m.Title({ text: "Score & Analysis Summary", level: "H3" }),
                            new sap.ui.layout.Grid({
                                defaultSpan: "XL4 L4 M6 S12",
                                content: [
                                    new sap.m.VBox({
                                        items: [
                                            new sap.m.Label({ text: "Case / Invoice", design: "Bold" }),
                                            new sap.m.Text({ text: (oCase.caseNumber || "") + " (" + (oCase.invoiceId || "") + ")" }),
                                            new sap.m.Label({ text: "Supplier", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ text: (oCase.supplierName || "") + " [" + (oCase.supplierId || "") + "]" })
                                        ]
                                    }),
                                    new sap.m.VBox({
                                        items: [
                                            new sap.m.Label({ text: "Final / Rule / ML Score", design: "Bold" }),
                                            new sap.m.Text({ text: Number(iFinalScore).toFixed(0) + "/100  (Rule: " + iRuleScore + " | ML: " + Number(iMlScore).toFixed(1) + ")" }),
                                            new sap.m.Label({ text: "Risk Level & Confidence", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.ObjectStatus({
                                                text: sRiskLevel + " (Confidence: " + sConfidence + ")",
                                                state: this.formatRiskState(sRiskLevel.toLowerCase())
                                            })
                                        ]
                                    }),
                                    new sap.m.VBox({
                                        items: [
                                            new sap.m.Label({ text: "Scoring Engine / Model", design: "Bold" }),
                                            new sap.m.Text({ text: sBackend + " (" + sModel + ")" }),
                                            new sap.m.Label({ text: "Vendor Risk / Country", design: "Bold" }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({ text: (vendorVer.riskRating || "unknown").toUpperCase() + " / " + (vendorVer.country || "N/A") + (vendorVer.blacklisted ? " [BLACKLISTED]" : "") })
                                        ]
                                    })
                                ]
                            }).addStyleClass("sapUiTinyMarginTop sapUiSmallMarginBottom"),

                            new sap.m.Panel({
                                headerText: "Why This Score Was Assigned (Reasoning & Recommendation)",
                                expandable: false,
                                content: [
                                    new sap.m.VBox({
                                        items: [
                                            new sap.m.Text({ text: sReasoning }),
                                            new sap.m.ObjectStatus({
                                                title: "Recommendation",
                                                text: sRecommendation,
                                                state: this.formatRiskState(sRiskLevel.toLowerCase())
                                            }).addStyleClass("sapUiTinyMarginTop"),
                                            new sap.m.Text({
                                                text: "Matched Text / Cue Indicators: " + aCues
                                            }).addStyleClass("sapUiTinyMarginTop")
                                        ]
                                    }).addStyleClass("sapUiTinyMargin")
                                ]
                            }).addStyleClass("sapUiSmallMarginBottom"),

                            new sap.m.Panel({
                                headerText: "Detected Signals & Contributing Evidence (" + signals.length + ")",
                                expandable: true,
                                expanded: true,
                                content: [oSignalsTable]
                            }).addStyleClass("sapUiSmallMarginBottom"),

                            new sap.m.Panel({
                                headerText: "Fraud Intelligence Matches (" + matches.length + ")",
                                expandable: true,
                                expanded: true,
                                content: [
                                    new sap.m.Text({ text: aIntelText.join("\n") }).addStyleClass("sapUiTinyMargin")
                                ]
                            }).addStyleClass("sapUiSmallMarginBottom"),

                            new sap.m.Panel({
                                headerText: "Agent Execution Trace (" + trace.length + " steps)",
                                expandable: true,
                                expanded: trace.length > 0,
                                content: [
                                    new sap.m.Text({ text: aTraceText.join("\n") }).addStyleClass("sapUiTinyMargin")
                                ]
                            })
                        ]
                    }).addStyleClass("sapUiSmallMargin")
                ],
                buttons: [
                    new sap.m.Button({
                        text: "Run / Refresh AI Assessment",
                        type: "Emphasized",
                        icon: "sap-icon://begin",
                        press: function() {
                            this._oExplainDialog.close();
                            this._runAssessment(oCase.ID, oCase.caseNumber);
                        }.bind(this)
                    }),
                    new sap.m.Button({
                        text: "Close",
                        press: function() {
                            this._oExplainDialog.close();
                        }.bind(this)
                    })
                ],
                afterClose: function() {
                    if (bRefreshOnClose) {
                        this._oPresenter.onInit();
                    }
                }.bind(this)
            });

            this.getView().addDependent(this._oExplainDialog);
            this._oExplainDialog.open();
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

                        const findings = typeof data.findings === 'string'
                            ? JSON.parse(data.findings)
                            : data.findings;

                        const oCaseFromModel = this._oPresenter && this._oPresenter._oDataModel
                            ? (this._oPresenter._oDataModel.getProperty("/cases") || []).find(c => c.ID === data.caseRef_ID)
                            : null;

                        const oCaseContext = oCaseFromModel || {
                            ID: data.caseRef_ID,
                            caseNumber: data.caseNumber || sCaseName,
                            supplierName: data.supplierName || "",
                            riskScore: data.riskScore || 0
                        };

                        this._openExplainabilityDialog(
                            "AI Assessment Explainability — " + (oCaseContext.caseNumber || sCaseName),
                            oCaseContext,
                            findings,
                            true
                        );
                    } else {
                        setTimeout(() => {
                            this._checkAssessmentCompletion(sAssessmentId, sCaseName);
                        }, 800);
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

        formatUpper: function (sVal) {
            return sVal ? String(sVal).toUpperCase() : "";
        },

        formatAmount: function (vAmount) {
            const n = Number(vAmount || 0);
            return n.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        },

        formatDate: function (sDate) {
            if (!sDate) {
                return "—";
            }
            const oDate = new Date(sDate);
            if (Number.isNaN(oDate.getTime())) {
                return String(sDate);
            }
            return oDate.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric"
            });
        },

        formatRiskIcon: function (sRiskLevel) {
            const mIcons = {
                "high": "sap-icon://error",
                "medium": "sap-icon://alert",
                "low": "sap-icon://sys-enter-2"
            };
            return mIcons[sRiskLevel] || "sap-icon://question-mark";
        },

        formatStatusIcon: function (sStatus) {
            const mIcons = {
                "open": "sap-icon://lateness",
                "investigating": "sap-icon://process",
                "approved": "sap-icon://accept",
                "rejected": "sap-icon://decline",
                "closed": "sap-icon://complete"
            };
            return mIcons[sStatus] || "";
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
