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

            // Explicit initial model so /busy is always present and bindings never go stale.
            const oModel = new JSONModel({
                busy: false,
                enrichmentBusy: false,
                enrichment: null,
                _caseId: "",        // canonical ID used for API calls; kept separately from API data
                caseNumber: "",
                status: "",
                riskLevel: "",
                riskScore: 0,
                invoiceAmount: 0,
                currency: "USD",
                supplierName: "",
                invoiceDate: "",
                createdAt: "",
                assignedTo: "",
                reviewer_note: "",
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

        /**
         * Load (or reload) the case from the API and merge into the detail model.
         * We merge rather than replace so that /busy is never destroyed.
         */
        _loadCaseDetails: async function (sCaseId) {
            const oModel = this.getView().getModel("detail");
            oModel.setProperty("/busy", true);

            try {
                const response = await fetch(`/api/v1/Cases/${sCaseId}`);
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const data = await response.json();

                // Normalise: both /api/v1/Cases (showcase, uppercase ID) and
                // /api/v1/cases (standard route, lowercase id) are handled.
                const canonicalId = data.ID || data.id || sCaseId;

                // Merge API data into the model while preserving /busy, /enrichment, /enrichmentBusy.
                // setProperty on each key avoids a full setData() that would wipe /busy.
                const merged = {
                    ...oModel.getData(),
                    ...data,
                    _caseId: canonicalId,
                    // Carry forward enrichment results if the API response includes them,
                    // otherwise keep whatever was already in the model.
                    enrichment: data.enrichment ?? oModel.getProperty("/enrichment"),
                    enrichmentBusy: false,
                    busy: false   // will be set to false in finally; include here for safety
                };
                oModel.setData(merged);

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
            // Use the stored canonical ID, fall back to either casing from API data.
            const sCaseId = oModel.getProperty("/_caseId")
                || oModel.getProperty("/ID")
                || oModel.getProperty("/id");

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
                    body: JSON.stringify({ caseId: sCaseId, assessmentType: "full" })
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const result = await response.json();
                MessageToast.show("Assessment started – analyzing case...");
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
                        MessageBox.warning("Assessment is taking longer than expected. Refresh to see results.");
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
         * Run offline supplier enrichment (IBAN, sanctions, company name checks).
         */
        onEnrichSupplier: async function () {
            const oModel = this.getView().getModel("detail");
            const sCaseId = oModel.getProperty("/_caseId")
                || oModel.getProperty("/ID")
                || oModel.getProperty("/id");

            if (!sCaseId) {
                MessageToast.show("No case loaded.");
                return;
            }

            oModel.setProperty("/enrichmentBusy", true);

            try {
                const response = await fetch(`/api/v1/Cases/${sCaseId}/enrich`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({})   // no IBAN hint in base flow; extend via dialog if needed
                });

                if (!response.ok) {
                    const err = await response.json().catch(() => ({}));
                    throw new Error(err.detail || `HTTP ${response.status}`);
                }

                const result = await response.json();
                oModel.setProperty("/enrichment", result.enrichment);

                const count = result.signalCount || 0;
                if (count > 0) {
                    MessageToast.show(`Enrichment complete — ${count} finding(s) require review.`);
                } else {
                    MessageToast.show("Enrichment complete — no issues found.");
                }
            } catch (error) {
                MessageBox.error(`Enrichment failed: ${error.message}`);
            } finally {
                oModel.setProperty("/enrichmentBusy", false);
            }
        },

        /**
         * Open the resolve dialog, seeded with the current case status.
         */
        onMoreActions: function () {
            if (!this._oResolveDialog) {
                this._oResolveDialog = this._buildResolveDialog();
                this.getView().addDependent(this._oResolveDialog);
            }

            const oModel = this.getView().getModel("detail");
            const currentStatus = oModel.getProperty("/status") || "";

            // Seed the dialog model with the case's current status and clear the note.
            const oDialogModel = this._oResolveDialog.getModel("resolve");
            // Pick a sensible default: keep the current status if it is a valid choice,
            // otherwise default to "reviewing".
            const validChoices = ["reviewing", "approved", "rejected", "closed"];
            const seed = validChoices.includes(currentStatus) ? currentStatus : "reviewing";
            oDialogModel.setData({ status: seed, reviewerNote: "" });

            this._oResolveDialog.open();
        },

        _buildResolveDialog: function () {
            const oDialogModel = new JSONModel({ status: "reviewing", reviewerNote: "" });

            // Build Select imperatively; use the change event to write back into the
            // model explicitly — imperative bindings on Select.selectedKey are one-way
            // in some UI5 versions and the change event is the reliable path.
            const oStatusSelect = new Select({
                width: "100%",
                items: [
                    new Item({ key: "reviewing", text: "Reviewing" }),
                    new Item({ key: "approved",  text: "Approved — no fraud found" }),
                    new Item({ key: "rejected",  text: "Rejected — fraud confirmed" }),
                    new Item({ key: "closed",    text: "Closed — no further action" })
                ],
                change: function (oEvt) {
                    oDialogModel.setProperty("/status", oEvt.getParameter("selectedItem").getKey());
                }
            });

            // Keep the Select in sync when the model is seeded before open().
            oDialogModel.attachPropertyChange(function (oEvt) {
                if (oEvt.getParameter("path") === "/status") {
                    oStatusSelect.setSelectedKey(oEvt.getParameter("value"));
                }
            });

            const oNoteArea = new TextArea({
                value: "{resolve>/reviewerNote}",
                width: "100%",
                rows: 4,
                placeholder: "Add a reviewer note (optional)…",
                maxLength: 2000,
                liveChange: function (oEvt) {
                    oDialogModel.setProperty("/reviewerNote", oEvt.getParameter("value"));
                }
            });

            const oContent = new VBox({
                items: [
                    new Label({ text: "New Status" }),
                    oStatusSelect,
                    new Label({ text: "Reviewer Note" }).addStyleClass("sapUiSmallMarginTop"),
                    oNoteArea
                ]
            }).addStyleClass("sapUiSmallMargin");

            const oDialog = new Dialog({
                title: "Resolve Case",
                contentWidth: "440px",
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

            // Use the stored canonical ID — handles both uppercase ID (showcase) and
            // lowercase id (standard cases route) without depending on API key casing.
            const sCaseId = oDetailModel.getProperty("/_caseId")
                || oDetailModel.getProperty("/ID")
                || oDetailModel.getProperty("/id");

            const sNewStatus  = oDialogModel.getProperty("/status");
            const sNote       = (oDialogModel.getProperty("/reviewerNote") || "").trim();

            if (!sCaseId) {
                MessageToast.show("No case loaded — cannot resolve.");
                return;
            }

            if (!sNewStatus) {
                MessageToast.show("Please select a status.");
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

                // Update only the fields that changed — no setData() so /busy is preserved.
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
                "open":          "Warning",
                "investigating": "Information",
                "reviewing":     "Warning",
                "reviewed":      "Information",
                "approved":      "Success",
                "rejected":      "Error",
                "closed":        "None"
            };
            return statusMap[sStatus] || "None";
        },

        formatRiskState: function (sRiskLevel) {
            const riskMap = {
                "high":    "Error",
                "medium":  "Warning",
                "low":     "Success",
                "unknown": "None"
            };
            return riskMap[sRiskLevel] || "None";
        },

        formatDate: function (sValue) {
            if (!sValue) { return "—"; }
            const oDate = new Date(sValue);
            if (isNaN(oDate.getTime())) { return sValue; }
            return oDate.toLocaleDateString(undefined, {
                year: "numeric", month: "short", day: "2-digit"
            });
        },

        formatDateTime: function (sValue) {
            if (!sValue) { return "—"; }
            const oDate = new Date(sValue);
            if (isNaN(oDate.getTime())) { return sValue; }
            return oDate.toLocaleString(undefined, {
                year: "numeric", month: "short", day: "2-digit",
                hour: "2-digit", minute: "2-digit"
            });
        }
    });
});
