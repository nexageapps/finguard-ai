sap.ui.define([], function () {
    "use strict";

    return {
        /**
         * Format risk level to status state
         */
        riskStatusState: function (sRiskLevel) {
            switch (sRiskLevel) {
                case "high":
                    return "Error";
                case "medium":
                    return "Warning";
                case "low":
                    return "Success";
                default:
                    return "None";
            }
        },

        /**
         * Format case status to state
         */
        caseStatusState: function (sStatus) {
            switch (sStatus) {
                case "closed":
                    return "Success";
                case "investigating":
                    return "Warning";
                case "open":
                    return "Information";
                default:
                    return "None";
            }
        },

        /**
         * Format date
         */
        formatDate: function (sDate) {
            if (!sDate) return "";
            const date = new Date(sDate);
            return date.toLocaleDateString() + " " + date.toLocaleTimeString();
        },

        /**
         * Format risk progress state
         */
        riskProgressState: function (sRiskLevel) {
            switch (sRiskLevel) {
                case "high":
                    return "Error";
                case "medium":
                    return "Warning";
                case "low":
                    return "Success";
                default:
                    return "None";
            }
        },

        /**
         * Format signal severity state
         */
        signalSeverityState: function (sSeverity) {
            switch (sSeverity) {
                case "high":
                    return "Error";
                case "medium":
                    return "Warning";
                case "low":
                    return "Information";
                default:
                    return "None";
            }
        },

        /**
         * Format recommendation message type
         */
        recommendationMessageType: function (sRiskLevel) {
            switch (sRiskLevel) {
                case "high":
                    return "Error";
                case "medium":
                    return "Warning";
                case "low":
                    return "Success";
                default:
                    return "Information";
            }
        }
    };
});
