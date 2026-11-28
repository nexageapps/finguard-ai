sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "finguard/presenter/DashboardPresenter",
    "finguard/model/CaseModel"
], function (Controller, DashboardPresenter, CaseModel) {
    "use strict";

    return Controller.extend("finguard.controller.Dashboard", {
        
        onInit: function () {
            // MVP Pattern: Controller delegates business logic to Presenter
            this._oPresenter = new DashboardPresenter(this.getView(), CaseModel);
            this._oPresenter.onInit();
        },

        /**
         * Handle tile press events
         */
        onTilePress: function(sTileType) {
            this._oPresenter.onTilePress(sTileType);
        },

        /**
         * Handle new case button
         */
        onNewCase: function() {
            this._oPresenter.onNewCase();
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
            const oCase = oContext.getObject();
            sap.m.MessageToast.show("View case: " + oCase.caseNumber);
            // TODO: Navigate to case detail view
        },

        /**
         * Handle run assessment
         */
        onAssess: function(oEvent) {
            const oContext = oEvent.getSource().getBindingContext("dashboard");
            const oCase = oContext.getObject();
            this._oPresenter.onRunAssessment(oCase.ID, "full");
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
