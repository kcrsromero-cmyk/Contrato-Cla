-- Additive only: two indexes. Nothing existing is altered or removed.
CREATE INDEX IF NOT EXISTS "contracts_entity_code_signature_date_idx" ON "contracts"("entity_code", "signature_date");
CREATE INDEX IF NOT EXISTS "persons_document_number_idx" ON "persons"("document_number");
