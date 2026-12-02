-- Additive only: three indexes. Nothing existing is altered or removed.
CREATE INDEX IF NOT EXISTS "contracts_status_idx" ON "contracts"("status");
CREATE INDEX IF NOT EXISTS "contracts_modality_idx" ON "contracts"("modality");
CREATE INDEX IF NOT EXISTS "contracts_contract_type_idx" ON "contracts"("contract_type");
