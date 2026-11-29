#!/bin/bash

##############################################################################
# Test Explainability Flow
##############################################################################

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

BASE_URL="http://localhost:4004"

echo -e "${YELLOW}🧪 Testing Explainability Flow...${NC}"
echo ""

# Step 1: Create investigation
echo "Step 1: Creating investigation for INV-50002..."
CREATE_RESPONSE=$(curl -s -X POST "$BASE_URL/api/v1/createInvestigation" \
  -H "Content-Type: application/json" \
  -d '{
    "invoiceId": "INV-50002",
    "supplierId": "VEND-3421",
    "supplierName": "Global Tech Solutions",
    "invoiceAmount": 45000,
    "invoiceDate": "2024-02-16",
    "bankAccountChanged": true
  }')

CASE_ID=$(echo "$CREATE_RESPONSE" | grep -o '"ID":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$CASE_ID" ]; then
    echo -e "${RED}❌ Failed to create case${NC}"
    echo "$CREATE_RESPONSE"
    exit 1
fi

echo -e "${GREEN}✓ Case created: $CASE_ID${NC}"
echo ""

# Step 2: Run assessment
echo "Step 2: Running AI assessment..."
ASSESS_RESPONSE=$(curl -s -X POST "$BASE_URL/api/v1/runAssessment" \
  -H "Content-Type: application/json" \
  -d "{
    \"caseId\": \"$CASE_ID\",
    \"assessmentType\": \"full\"
  }")

ASSESSMENT_ID=$(echo "$ASSESS_RESPONSE" | grep -o '"ID":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$ASSESSMENT_ID" ]; then
    echo -e "${RED}❌ Failed to start assessment${NC}"
    echo "$ASSESS_RESPONSE"
    exit 1
fi

echo -e "${GREEN}✓ Assessment started: $ASSESSMENT_ID${NC}"
echo "Waiting for assessment to complete..."
sleep 3

# Step 3: Check assessment status
echo ""
echo "Step 3: Checking assessment status..."
ASSESSMENT_STATUS=$(curl -s "$BASE_URL/api/v1/Assessments/$ASSESSMENT_ID" | grep -o '"status":"[^"]*"' | cut -d'"' -f4)

echo "Assessment status: $ASSESSMENT_STATUS"

# Step 4: Get case with explainability
echo ""
echo "Step 4: Fetching case with explainability..."
CASE_DATA=$(curl -s "$BASE_URL/api/v1/Cases/$CASE_ID")

# Check if explainability exists
if echo "$CASE_DATA" | grep -q '"explainability"'; then
    echo -e "${GREEN}✓ Explainability data present${NC}"
    
    # Extract key fields
    echo ""
    echo "Risk Score: $(echo "$CASE_DATA" | grep -o '"riskScore":[0-9]*' | cut -d':' -f2)"
    echo "Risk Level: $(echo "$CASE_DATA" | grep -o '"riskLevel":"[^"]*"' | head -1 | cut -d'"' -f4)"
    echo "Status: $(echo "$CASE_DATA" | grep -o '"status":"[^"]*"' | head -1 | cut -d'"' -f4)"
    
    # Check for explainability sections
    echo ""
    echo "Explainability Sections:"
    if echo "$CASE_DATA" | grep -q '"summary"'; then
        echo -e "  ${GREEN}✓${NC} Summary"
    fi
    if echo "$CASE_DATA" | grep -q '"reasoning"'; then
        echo -e "  ${GREEN}✓${NC} Reasoning"
    fi
    if echo "$CASE_DATA" | grep -q '"recommendation"'; then
        echo -e "  ${GREEN}✓${NC} Recommendation"
    fi
    if echo "$CASE_DATA" | grep -q '"documentAnalysis"'; then
        echo -e "  ${GREEN}✓${NC} Document Analysis"
    fi
    if echo "$CASE_DATA" | grep -q '"vendorVerification"'; then
        echo -e "  ${GREEN}✓${NC} Vendor Verification"
    fi
    if echo "$CASE_DATA" | grep -q '"fraudDetection"'; then
        echo -e "  ${GREEN}✓${NC} Fraud Detection"
    fi
    if echo "$CASE_DATA" | grep -q '"intelligenceSearch"'; then
        echo -e "  ${GREEN}✓${NC} Intelligence Search"
    fi
    if echo "$CASE_DATA" | grep -q '"agentTrace"'; then
        echo -e "  ${GREEN}✓${NC} Agent Trace"
    fi
    
    # Check signals
    SIGNAL_COUNT=$(echo "$CASE_DATA" | grep -o '"signals":\[' | wc -l)
    if [ "$SIGNAL_COUNT" -gt 0 ]; then
        echo -e "  ${GREEN}✓${NC} Signals (detected fraud indicators)"
    fi
    
else
    echo -e "${RED}❌ Explainability data missing${NC}"
    echo "Response preview:"
    echo "$CASE_DATA" | head -50
    exit 1
fi

echo ""
echo -e "${GREEN}✨ Explainability test passed!${NC}"
echo ""
echo "View in UI:"
echo "  1. Open: $BASE_URL"
echo "  2. Find case: $(echo "$CREATE_RESPONSE" | grep -o '"caseNumber":"[^"]*"' | cut -d'"' -f4)"
echo "  3. Click 'View Details' to see full explainability"
