sap.ui.define([
    "sap/ui/base/Object",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (BaseObject, MessageBox, MessageToast) {
    "use strict";

    var DashboardPresenter = BaseObject.extend("finguard.presenter.DashboardPresenter", {

        constructor: function(oView, oCaseModel) {
            BaseObject.call(this);
            this._oView = oView;
            this._oCaseModel = oCaseModel;
            this._oDataModel = oCaseModel.createCaseModel();
            this._oView.setModel(this._oDataModel, "dashboard");
        },

        /**
         * Initialize dashboard - load cases
         */
        onInit: function() {
            this._loadCases();
        },

        /**
         * Handle tile press - navigate to case details
         */
        onTilePress: function(sTileType) {
            switch(sTileType) {
                case "total":
                    this._filterCases("");
                    break;
                case "open":
                    this._filterCases("open");
                    break;
                case "highRisk":
                    this._filterCasesByRisk("high");
                    break;
                case "investigating":
                    this._filterCases("investigating");
                    break;
            }
        },

        /**
         * Handle new case button press
         */
        onNewCase: function() {
            // Open dialog to create new investigation
            MessageBox.information("New Case dialog will open here");
        },

        /**
         * Handle case selection from list
         */
        onCaseSelect: function(oCase) {
            this._oDataModel.setProperty("/selectedCase", oCase);
            MessageToast.show(`Selected case: ${oCase.caseNumber}`);
        },

        /**
         * Handle run assessment button
         */
        onRunAssessment: function(sCaseId, sAssessmentType) {
            const that = this;
            this._setBusy(true);
            
            this._oCaseModel.runAssessment(this._oDataModel, sCaseId, sAssessmentType)
                .then(function(oAssessment) {
                    MessageToast.show("Assessment started successfully");
                    that._loadCases(); // Refresh
                })
                .catch(function(oError) {
                    MessageBox.error("Failed to start assessment: " + oError.message);
                })
                .finally(function() {
                    that._setBusy(false);
                });
        },

        /**
         * Handle create investigation
         */
        onCreateInvestigation: function(oInvoiceData) {
            const that = this;
            this._setBusy(true);
            
            this._oCaseModel.createInvestigation(this._oDataModel, oInvoiceData)
                .then(function(oCase) {
                    MessageToast.show(`Case ${oCase.caseNumber} created successfully`);
                    that._loadCases();
                })
                .catch(function(oError) {
                    MessageBox.error("Failed to create case: " + oError.message);
                })
                .finally(function() {
                    that._setBusy(false);
                });
        },

        /**
         * Load cases from backend
         * @private
         */
        _loadCases: function() {
            const that = this;
            this._setBusy(true);
            
            this._oCaseModel.fetchCases(this._oDataModel)
                .then(function() {
                    console.log("Cases loaded successfully");
                })
                .catch(function(oError) {
                    MessageBox.error("Failed to load cases: " + oError.message);
                })
                .finally(function() {
                    that._setBusy(false);
                });
        },

        /**
         * Filter cases by status
         * @private
         */
        _filterCases: function(sStatus) {
            this._oDataModel.setProperty("/filters/status", sStatus);
            MessageToast.show(`Filtered by status: ${sStatus || "all"}`);
        },

        /**
         * Filter cases by risk level
         * @private
         */
        _filterCasesByRisk: function(sRiskLevel) {
            this._oDataModel.setProperty("/filters/riskLevel", sRiskLevel);
            MessageToast.show(`Filtered by risk: ${sRiskLevel}`);
        },

        /**
         * Set busy indicator
         * @private
         */
        _setBusy: function(bBusy) {
            this._oView.setBusy(bBusy);
        },

        /**
         * Get statistics for dashboard
         */
        getStatistics: function() {
            return this._oDataModel.getProperty("/statistics");
        },

        /**
         * Get filtered cases
         */
        getFilteredCases: function() {
            const aCases = this._oDataModel.getProperty("/cases");
            const oFilters = this._oDataModel.getProperty("/filters");
            
            return aCases.filter(oCase => {
                if (oFilters.status && oCase.status !== oFilters.status) {
                    return false;
                }
                if (oFilters.riskLevel && oCase.riskLevel !== oFilters.riskLevel) {
                    return false;
                }
                return true;
            });
        }
    });
    
    return DashboardPresenter;
});
