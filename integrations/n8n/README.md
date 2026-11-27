# n8n integrations

n8n is the automation and connector layer, not the authoritative fraud decision engine.

Planned workflows:
1. Scheduled public fraud-advisory ingestion → source validation → Intel API.
2. Invoice received → file validation → Document API → Detection API.
3. Case raised → Teams/email notification → human review.
4. Reviewer-approved action → controlled SAP adapter (initially read-only).

Export tested workflows as JSON here. Never commit n8n credentials, webhook secrets or workflow exports containing secrets.
