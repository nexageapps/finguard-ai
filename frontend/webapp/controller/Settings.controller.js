sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("finguard.controller.Settings", {

        onInit: function () {
            const oModel = new JSONModel({
                hfClassificationModel: "ProsusAI/finbert",
                hfEmbeddingModel: "BAAI/bge-small-en-v1.5",
                llmProvider: "huggingface",
                llmModel: "nvidia/Llama-3.1-Nemotron-70B-Instruct-HF",
                fusionAlpha: 0.65,
                highRiskThreshold: 70,
                mediumRiskThreshold: 40,
                humanReviewRequired: true,
                demoShowcaseMode: false,
                hfSpaceRepo: "",
                deployCommand: "export HF_SPACE_REPO=your-username/finguard-ai && ./deploy-hf.sh",
                secretsStatus: {
                    anthropicConfigured: false,
                    huggingfaceConfigured: false,
                    hfTokenConfigured: false,
                    sapConfigured: false,
                    postgresConfigured: false
                },
                services: {
                    capNodeBackend: "unknown",
                    postgres: "unknown",
                    fastApiLangGraph: "unknown"
                },
                hfModelStatus: {
                    overall: "checking",
                    useInference: true,
                    classificationStatus: "unknown",
                    classificationCached: false,
                    explainabilityStatus: "unknown",
                    explainabilityCached: false,
                    embeddingStatus: "unknown",
                    embeddingCached: false,
                    timestamp: null
                },
                hfChecks: []
            });
            this.getView().setModel(oModel, "settings");
            this._loadAll();
        },

        onModelChange: function(oEvent) {
            const sSelectedKey = oEvent.getParameter("selectedItem").getKey();
            const oModel = this.getView().getModel("settings");
            
            // Update model in the model
            const sControlId = oEvent.getSource().getId();
            if (sControlId.includes("classification")) {
                oModel.setProperty("/hfClassificationModel", sSelectedKey);
            } else if (sControlId.includes("embedding")) {
                oModel.setProperty("/hfEmbeddingModel", sSelectedKey);
            } else if (sControlId.includes("explainability")) {
                oModel.setProperty("/llmModel", sSelectedKey);
            }
            
            MessageToast.show("Model selection updated. Click 'Save Settings' to apply.");
        },

        onProviderChange: function(oEvent) {
            const sSelectedKey = oEvent.getParameter("selectedItem").getKey();
            const oModel = this.getView().getModel("settings");
            oModel.setProperty("/llmProvider", sSelectedKey);
            
            // Update default model based on provider
            if (sSelectedKey === "huggingface") {
                oModel.setProperty("/llmModel", "nvidia/Llama-3.1-Nemotron-70B-Instruct-HF");
            } else if (sSelectedKey === "anthropic") {
                oModel.setProperty("/llmModel", "claude-3-5-sonnet-20241022");
            } else {
                oModel.setProperty("/llmModel", "offline-fallback");
            }
            
            MessageToast.show("Provider updated. Click 'Save Settings' to apply.");
        },

        onWarmUpModel: function(sModelType) {
            MessageBox.information(
                "Warm-up will send a test request to HuggingFace to cache the model. This may take 20-30 seconds for the first load.",
                {
                    title: "Warm Up " + sModelType + " Model",
                    actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                    onClose: (sAction) => {
                        if (sAction === MessageBox.Action.OK) {
                            this.getView().setBusy(true);
                            MessageToast.show("Warming up model, this may take 20-30 seconds...");
                            
                            fetch("/api/v1/hf-models/warmup", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ modelType: sModelType })
                            })
                                .then(r => r.json())
                                .then((result) => {
                                    MessageToast.show("Model warm-up completed!");
                                    this._loadAll(); // Refresh status
                                })
                                .catch((err) => {
                                    MessageBox.error("Model warm-up failed: " + err.message);
                                })
                                .finally(() => {
                                    this.getView().setBusy(false);
                                });
                        }
                    }
                }
            );
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("dashboard");
        },        onRefresh: function () {
            this._loadAll();
            MessageToast.show("Admin settings and service health refreshed");
        },

        _loadAll: function () {
            const oModel = this.getView().getModel("settings");
            this.getView().setBusy(true);

            Promise.all([
                fetch("/api/v1/settings").then(r => r.json()),
                fetch("/api/v1/showcase/hf-checklist").then(r => r.json()),
                fetch("/api/v1/hf-models/status").then(r => r.json()).catch(() => ({
                    overall: "error",
                    useInference: true,
                    models: []
                }))
            ])
                .then(([oSettings, oChecklist, oHfStatus]) => {
                    // Parse HF model status
                    const hfModelStatus = {
                        overall: oHfStatus.overall || "unknown",
                        useInference: oHfStatus.useInference !== false,
                        timestamp: oHfStatus.timestamp
                    };

                    // Extract individual model statuses
                    if (oHfStatus.models && Array.isArray(oHfStatus.models)) {
                        oHfStatus.models.forEach(model => {
                            if (model.name === 'classification') {
                                hfModelStatus.classificationStatus = model.status || 'unknown';
                                hfModelStatus.classificationCached = model.cached || false;
                                hfModelStatus.classificationMessage = model.message;
                            } else if (model.name === 'explainability') {
                                hfModelStatus.explainabilityStatus = model.status || 'unknown';
                                hfModelStatus.explainabilityCached = model.cached || false;
                                hfModelStatus.explainabilityMessage = model.message;
                            } else if (model.name === 'embedding') {
                                hfModelStatus.embeddingStatus = model.status || 'unknown';
                                hfModelStatus.embeddingCached = model.cached || false;
                                hfModelStatus.embeddingMessage = model.message;
                            }
                        });
                    }

                    oModel.setData({
                        ...oModel.getData(),
                        ...oSettings,
                        hfChecks: oChecklist.checks || [],
                        deployCommand: oChecklist.deployCommand || oModel.getProperty("/deployCommand"),
                        hfModelStatus: hfModelStatus
                    });
                })
                .catch((err) => {
                    MessageBox.error("Failed to load admin settings: " + err.message);
                })
                .finally(() => {
                    this.getView().setBusy(false);
                });
        },

        onSaveSettings: function () {
            const oModel = this.getView().getModel("settings");
            const oData = oModel.getData();

            this.getView().setBusy(true);
            fetch("/api/v1/settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    demoShowcaseMode: oData.demoShowcaseMode,
                    hfClassificationModel: oData.hfClassificationModel,
                    hfEmbeddingModel: oData.hfEmbeddingModel,
                    llmProvider: oData.llmProvider,
                    llmModel: oData.llmModel,
                    fusionAlpha: Number(oData.fusionAlpha),
                    highRiskThreshold: Number(oData.highRiskThreshold),
                    mediumRiskThreshold: Number(oData.mediumRiskThreshold),
                    humanReviewRequired: Boolean(oData.humanReviewRequired),
                    hfSpaceRepo: oData.hfSpaceRepo
                })
            })
                .then(r => {
                    if (!r.ok) {
                        throw new Error("HTTP " + r.status);
                    }
                    return r.json();
                })
                .then(() => {
                    MessageToast.show("Admin settings saved");
                    this._loadAll();
                })
                .catch((err) => {
                    MessageBox.error("Failed to save settings: " + err.message);
                })
                .finally(() => {
                    this.getView().setBusy(false);
                });
        },

        onCopyDeployCommand: function () {
            const sCmd = this.getView().getModel("settings").getProperty("/deployCommand");
            this._copyText(sCmd, "Hugging Face deploy command copied to clipboard");
        },

        onCopySpaceYaml: function () {
            const sYaml = [
                "---",
                "title: FinGuard AI",
                "colorFrom: blue",
                "colorTo: indigo",
                "sdk: docker",
                "app_port: 7860",
                "---"
            ].join("\n");
            this._copyText(sYaml, "Hugging Face Space YAML header copied");
        },

        onOpenHfSpaces: function () {
            window.open("https://huggingface.co/new-space?sdk=docker", "_blank", "noopener,noreferrer");
        },

        _copyText: function (sText, sSuccessMsg) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(sText)
                    .then(() => MessageToast.show(sSuccessMsg))
                    .catch(() => MessageBox.information(sText, { title: "Copy Manually" }));
            } else {
                MessageBox.information(sText, { title: "Copy Manually" });
            }
        }
    });
});
