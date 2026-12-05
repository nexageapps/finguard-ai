sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("finguard.controller.CaseDetail", {

        onInit: function () {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("caseDetail").attachPatternMatched(this._onRouteMatched, this);
            
            // Initialize detail model
            const oModel = new JSONModel({
                busy: false,
                caseNumber: "",
                status: "",
                riskLevel: "",
                riskScore: 0,
                signals: [],
                explainability: {
                    summary: {},
                    reasoning: "",
                    recommendation: "",
                    documentAnalysis: {},
                    vendorVerification: {},
                    fraudDetection: {},
                    intelligenceSearch: { matches: [] },
                    agentTrace: []
                }
            });
            this.getView().setModel(oModel, "detail");
        },

        _onRouteMatched: function (oEvent) {
            const sCaseId = oEvent.getParameter("arguments").caseId;
            this._loadCaseDetails(sCaseId);
        },

        _loadCaseDetails: async function (sCaseId) {
            const oModel = this.getView().getModel("detail");
            oModel.setProperty("/busy", true);

            try {
                const response = await fetch(`/api/v1/Cases/${sCaseId}`);
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                
                const data = await response.json();
                
                // Set the case data
                oModel.setData(data);
                
                MessageToast.show("Case details loaded");
            } catch (error) {
                MessageBox.error(`Failed to load case details: ${error.message}`);
            } finally {
                oModel.setProperty("/busy", false);
            }
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("dashboard");
        },

        onRunAssessment: async function () {
            const oModel = this.getView().getModel("detail");
            const sCaseId = oModel.getProperty("/ID");

            MessageBox.confirm(
                "Run AI-powered fraud assessment on this case?",
                {
                    title: "Run Assessment",
                    actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                    onClose: async (sAction) => {
                        if (sAction === MessageBox.Action.YES) {
                            await this._executeAssessment(sCaseId);
                        }
                    }
                }
            );
        },

        _executeAssessment: async function (sCaseId) {
            const oModel = this.getView().getModel("detail");
            oModel.setProperty("/busy", true);

            try {
                const response = await fetch("/api/v1/runAssessment", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        caseId: sCaseId,
                        assessmentType: "full"
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const result = await response.json();
                MessageToast.show("Assessment started - analyzing case...");

                // Poll for completion
                this._pollAssessmentStatus(result.ID, sCaseId);
            } catch (error) {
                MessageBox.error(`Failed to start assessment: ${error.message}`);
                oModel.setProperty("/busy", false);
            }
        },

        _pollAssessmentStatus: function (sAssessmentId, sCaseId) {
            const oModel = this.getView().getModel("detail");
            let attempts = 0;
            const maxAttempts = 20;

            const checkStatus = async () => {
                attempts++;
                
                try {
                    const response = await fetch(`/api/v1/Assessments/${sAssessmentId}`);
                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }

                    const assessment = await response.json();

                    if (assessment.status === "completed") {
                        MessageToast.show("✅ Assessment complete!");
                        oModel.setProperty("/busy", false);
                        // Reload case details to show updated results
                        this._loadCaseDetails(sCaseId);
                    } else if (attempts >= maxAttempts) {
                        MessageBox.warning("Assessment is taking longer than expected. Please refresh the page.");
                        oModel.setProperty("/busy", false);
                    } else {
                        // Check again in 2 seconds
                        setTimeout(checkStatus, 2000);
                    }
                } catch (error) {
                    console.error("Error checking assessment status:", error);
                    oModel.setProperty("/busy", false);
                }
            };

            checkStatus();
        },

        onMoreActions: function (oEvent) {
            MessageToast.show("Additional actions coming soon");
        },

        formatStatusState: function (sStatus) {
            const statusMap = {
                "open": "Warning",
                "investigating": "Information",
                "under_review": "Warning",
                "approved": "Success",
                "rejected": "Error",
                "closed": "None"
            };
            return statusMap[sStatus] || "None";
        },

        formatRiskState: function (sRiskLevel) {
            const riskMap = {
                "high": "Error",
                "medium": "Warning",
                "low": "Success",
                "unknown": "None"
            };
            return riskMap[sRiskLevel] || "None";
        },

        formatDate: function (sValue) {
            if (!sValue) {
                return "—";
            }
            const oDate = new Date(sValue);
            if (isNaN(oDate.getTime())) {
                return sValue;
            }
            return oDate.toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "2-digit"
            });
        },

        formatDateTime: function (sValue) {
            if (!sValue) {
                return "—";
            }
            const oDate = new Date(sValue);
            if (isNaN(oDate.getTime())) {
                return sValue;
            }
            return oDate.toLocaleString(undefined, {
                year: "numeric",
                month: "short",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit"
            });
        }
    });
});
