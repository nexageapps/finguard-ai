# Optional Rust risk engine

Rust is deliberately not part of the initial MVP. Consider introducing this service only after profiling shows a specific CPU, throughput or reliability bottleneck in deterministic processing.

Potential scope:
- High-volume invoice fingerprinting.
- Deterministic supplier and payment-field normalization.
- Streaming rule evaluation.

The service must return typed signals and evidence references. It must not make autonomous payment decisions. Keep the Python implementation as the reference behaviour and use parity tests before adopting a Rust implementation.
