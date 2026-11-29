#!/bin/bash

##############################################################################
# FinGuard AI - UI Test Script
# Verifies all pages load correctly
##############################################################################

set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🧪 Testing FinGuard AI UI...${NC}"
echo ""

BASE_URL="http://localhost:4004"

# Check if server is running
echo "Checking if server is running..."
if ! curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health" | grep -q "200"; then
    echo -e "${RED}❌ Server not running at $BASE_URL${NC}"
    echo "Start the server with: cd backend && npm start"
    exit 1
fi

echo -e "${GREEN}✓ Server is running${NC}"
echo ""

# Test Dashboard
echo "Testing Dashboard..."
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/")
if [ "$STATUS" = "200" ]; then
    echo -e "${GREEN}✓ Dashboard loads (HTTP 200)${NC}"
else
    echo -e "${RED}❌ Dashboard failed (HTTP $STATUS)${NC}"
fi

# Test API endpoints
echo ""
echo "Testing API endpoints..."

# Cases API
echo -n "  Cases API: "
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/v1/Cases")
if [ "$STATUS" = "200" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ (HTTP $STATUS)${NC}"
fi

# Settings API
echo -n "  Settings API: "
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/v1/settings")
if [ "$STATUS" = "200" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ (HTTP $STATUS)${NC}"
fi

# Invoice Lookup
echo -n "  Invoice Lookup: "
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/v1/lookupInvoice/INV-50002")
if [ "$STATUS" = "200" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ (HTTP $STATUS)${NC}"
fi

# AI Service (if available)
echo -n "  AI Service: "
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/v1/ai/generateEmbedding" -X POST -H "Content-Type: application/json" -d '{"text":"test"}')
if [ "$STATUS" = "200" ] || [ "$STATUS" = "201" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${YELLOW}⚠ Not available (HTTP $STATUS)${NC}"
fi

echo ""
echo -e "${YELLOW}📋 Manual Tests:${NC}"
echo "1. Open: $BASE_URL"
echo "2. Click 'Settings' icon (top right) → Verify Settings page loads"
echo "3. Click 'New Investigation' → Enter INV-50002 → Click 'Fetch Details'"
echo "4. Create case → Click 'View Details' → Verify explainability sections"
echo "5. Click 'Run Assessment' → Wait for completion → Check results"
echo ""
echo -e "${GREEN}✨ Automated tests complete!${NC}"
