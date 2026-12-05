sap.ui.define([
    "sap/ui/model/json/JSONModel"
], function (JSONModel) {
    "use strict";

    return {
        /**
         * Create a JSON model for case management
         */
        createCaseModel: function() {
            return new JSONModel({
                cases: [],
                selectedCase: null,
                filters: {
                    search: "",
                    status: "",
                    riskLevel: "",
                    priority: ""
                },
                statistics: {
                    totalCases: 0,
                    openCases: 0,
                    highRiskCases: 0,
                    avgRiskScore: 0
                }
            });
        },

        /**
         * Fetch cases from backend
         */
        fetchCases: function(oModel) {
            const sUrl = "/api/v1/Cases?$expand=signals,documents";
            
            return fetch(sUrl)
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => {
                    const aCases = data.value || [];
                    oModel.setProperty("/allCases", JSON.parse(JSON.stringify(aCases)));
                    oModel.setProperty("/cases", aCases);
                    this._updateStatistics(oModel);
                    return aCases;
                })
                .catch(error => {
                    console.error("Error fetching cases:", error);
                    throw error;
                });
        },

        /**
         * Create a new investigation
         */
        createInvestigation: function(oModel, oInvoiceData) {
            const sUrl = "/api/v1/createInvestigation";
            
            return fetch(sUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(oInvoiceData)
            })
            .then(response => response.json())
            .then(data => {
                // Add new case to model
                const aCases = oModel.getProperty("/cases");
                aCases.unshift(data);
                oModel.setProperty("/cases", aCases);
                this._updateStatistics(oModel);
                return data;
            });
        },

        /**
         * Run assessment on a case
         */
        runAssessment: function(oModel, sCaseId, sAssessmentType) {
            const sUrl = "/api/v1/runAssessment";
            
            return fetch(sUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    caseId: sCaseId,
                    assessmentType: sAssessmentType
                })
            })
            .then(response => response.json())
            .then(data => {
                // Update case status
                this._updateCaseInModel(oModel, sCaseId, { status: "investigating" });
                return data;
            });
        },

        /**
         * Get case by ID
         */
        getCaseById: function(oModel, sCaseId) {
            const aCases = oModel.getProperty("/cases");
            return aCases.find(oCase => oCase.ID === sCaseId);
        },

        /**
         * Update statistics
         * @private
         */
        _updateStatistics: function(oModel) {
            const aCases = oModel.getProperty("/cases");
            
            const oStats = {
                totalCases: aCases.length,
                openCases: aCases.filter(c => c.status === "open").length,
                highRiskCases: aCases.filter(c => c.riskLevel === "high").length,
                avgRiskScore: aCases.length > 0 
                    ? Math.round(aCases.reduce((sum, c) => sum + (c.riskScore || 0), 0) / aCases.length)
                    : 0
            };
            
            oModel.setProperty("/statistics", oStats);
        },

        /**
         * Update a case in the model
         * @private
         */
        _updateCaseInModel: function(oModel, sCaseId, oUpdates) {
            const aCases = oModel.getProperty("/cases");
            const iIndex = aCases.findIndex(c => c.ID === sCaseId);
            
            if (iIndex >= 0) {
                Object.assign(aCases[iIndex], oUpdates);
                oModel.setProperty("/cases", aCases);
                this._updateStatistics(oModel);
            }
        }
    };
});
