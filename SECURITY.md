# Security policy

## Reporting a vulnerability

Please do not disclose vulnerabilities publicly. Use GitHub private vulnerability reporting if enabled for this repository, or contact the repository maintainer privately.

## Handling sensitive data

FinGuard AI may process financial documents and supplier information. Do not submit real invoices, bank details, credentials, or personal information in public issues or discussions. Use synthetic data for demos and development.

Production deployments require a security review tailored to the environment, including a threat model, privacy review, access controls, encryption, secrets management, retention policy, and security testing. Never commit credentials or environment-specific secrets. If a credential was committed, revoke or rotate it; removing it from the latest version does not remove it from Git history.
