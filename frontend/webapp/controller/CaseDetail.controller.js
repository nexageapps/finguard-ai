sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/VBox",
    "sap/m/Label",
    "sap/m/Select",
    "sap/m/TextArea",
    "sap/ui/core/Item"
], function (Controller, JSONModel, MessageBox, MessageToast, Dialog, Button, VBox, Label, Select, TextArea, Item) {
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
                        MessageToast.show("Assessment complete!");
                        oModel.setProperty("/busy", false);
                        this._loadCaseDetails(sCaseId);
                    } else if (attempts >= maxAttempts) {
                        MessageBox.warning("Assessment is taking longer than expected. Please refresh the page.");
                        oModel.setProperty("/busy", false);
                    } else {
                        setTimeout(checkStatus, 2000);
                    }
                } catch (error) {
                    console.error("Error checking assessment status:", error);
                    oModel.setProperty("/busy", false);
                }
            };

            checkStatus();
        },

        /**
         * Open the resolve / close case dialog.
         */
        onMoreActions: function (oEvent) {
            if (!this._oResolveDialog) {
                this._oResolveDialog = this._buildResolveDialog();
                this.getView().addDependent(this._oResolveDialog);
            }

            // Seed dialog with current status
            const oModel = this.getView().getModel("detail");
            const oDialogModel = this._oResolveDialog.getModel("resolve");
            oDialogModel.setProperty("/status", oModel.getProperty("/status") || "reviewed");
            oDialogModel.setProperty("/reviewerNote", "");

            this._oResolveDialog.open();
        },

        _buildResolveDialog: function () {
            const oDialogModel = new JSONModel({
                status: "reviewed",
                reviewerNote: ""
            });

            const oStatusSelect = new Select("resolveStatusSelect", {
                selectedKey: "{resolve>/status}",
                width: "100%",
                items: [
                    new Item({ key: "reviewing", text: "Reviewing" }),
                    new Item({ key: "approved",  text: "Approved — no fraud found" }),
                    new Item({ key: "rejected",  text: "Rejected — fraud confirmed" }),
                    new Item({ key: "closed",    text: "Closed — no further action" })
                ]
            });

            const oNoteArea = new TextArea({
                value: "{resolve>/reviewerNote}",
                width: "100%",
                rows: 4,
                placeholder: "Add a reviewer note (optional)…",
                maxLength: 2000
            });

            const oContent = new VBox({
                items: [
                    new Label({ text: "New Status", labelFor: "resolveStatusSelect" }),
                    oStatusSelect,
                    new Label({ text: "Reviewer Note", labelFor: oNoteArea }).addStyleClass("sapUiSmallMarginTop"),
                    oNoteArea
                ]
            }).addStyleClass("sapUiSmallMargin");

            const oDialog = new Dialog({
                title: "Resolve Case",
                contentWidth: "420px",
                content: [oContent],
                beginButton: new Button({
                    text: "Save",
                    type: "Emphasized",
                    press: this._onResolveConfirm.bind(this)
                }),
                endButton: new Button({
                    text: "Cancel",
                    press: () => this._oResolveDialog.close()
                })
            });

            oDialog.setModel(oDialogModel, "resolve");
            return oDialog;
        },

        _onResolveConfirm: async function () {
            const oDetailModel = this.getView().getModel("detail");
            const oDialogModel = this._oResolveDialog.getModel("resolve");
            const sCaseId = oDetailModel.getProperty("/ID");
            const sNewStatus = oDialogModel.getProperty("/status");
            const sNote = (oDialogModel.getProperty("/reviewerNote") || "").trim();

            if (!sCaseId) {
                MessageToast.show("No case loaded");
                return;
            }

            this._oResolveDialog.close();
            oDetailModel.setProperty("/busy", true);

            try {
                const body = { status: sNewStatus };
                if (sNote) {
                    body.reviewer_note = sNote;
                }

                const response = await fetch(`/api/v1/Cases/${sCaseId}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body)
                });

                if (!response.ok) {
                    const err = await response.json().catch(() => ({}));
                    throw new Error(err.detail || `HTTP ${response.status}`);
                }

                const updated = await response.json();
                oDetailModel.setProperty("/status", updated.status);
                if (updated.reviewer_note !== undefined) {
                    oDetailModel.setProperty("/reviewer_note", updated.reviewer_note);
                }

                MessageToast.show(`Case status updated to "${sNewStatus}"`);
            } catch (error) {
                MessageBox.error(`Failed to update case: ${error.message}`);
            } finally {
                oDetailModel.setProperty("/busy", false);
            }
        },

        formatStatusState: function (sStatus) {
            const statusMap = {
                "open": "Warning",
                "investigating": "Information",
                "reviewing": "Warning",
                "reviewed": "Information",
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
