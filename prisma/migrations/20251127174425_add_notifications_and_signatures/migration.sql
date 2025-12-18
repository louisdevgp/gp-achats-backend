-- AlterTable
ALTER TABLE `notifications` ADD COLUMN `channel` VARCHAR(50) NOT NULL DEFAULT 'email',
    ADD COLUMN `email_sent_at` DATETIME(0) NULL,
    ADD COLUMN `meta` JSON NULL,
    ADD COLUMN `sent_by_whatsapp` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `whatsapp_sent_at` DATETIME(0) NULL;

-- AlterTable
ALTER TABLE `receptions` ADD COLUMN `signature_daf_url` VARCHAR(500) NULL,
    ADD COLUMN `signature_directeur_url` VARCHAR(500) NULL,
    ADD COLUMN `signature_recu_par_url` VARCHAR(500) NULL;

-- AlterTable
ALTER TABLE `validation_steps` ADD COLUMN `signature_url` VARCHAR(500) NULL;

-- AddForeignKey
ALTER TABLE `agents` ADD CONSTRAINT `fk_agent_departement` FOREIGN KEY (`departement_id`) REFERENCES `departements`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `agents` ADD CONSTRAINT `fk_agent_direction` FOREIGN KEY (`direction_id`) REFERENCES `directions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `agents` ADD CONSTRAINT `fk_agent_manager` FOREIGN KEY (`manager_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `agents` ADD CONSTRAINT `fk_agent_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `agents` ADD CONSTRAINT `fk_agent_service` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `agents` ADD CONSTRAINT `fk_agent_user` FOREIGN KEY (`user_id`) REFERENCES `utilisateurs`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `fk_audit_user` FOREIGN KEY (`user_id`) REFERENCES `utilisateurs`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `conditions_paiement` ADD CONSTRAINT `fk_cond_paiement_demande` FOREIGN KEY (`demande_id`) REFERENCES `demandes_paiement`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `conditions_paiement` ADD CONSTRAINT `fk_cond_paiement_paiement` FOREIGN KEY (`paiement_id`) REFERENCES `paiements`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `delegations` ADD CONSTRAINT `fk_delegation_creator` FOREIGN KEY (`created_by_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `delegations` ADD CONSTRAINT `fk_delegation_delegate` FOREIGN KEY (`delegate_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `delegations` ADD CONSTRAINT `fk_delegation_principal` FOREIGN KEY (`principal_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `demandes_paiement` ADD CONSTRAINT `fk_demande_ajournee_par` FOREIGN KEY (`ajournee_par_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `demandes_paiement` ADD CONSTRAINT `fk_demande_demandeur` FOREIGN KEY (`demandeur_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `demandes_paiement` ADD CONSTRAINT `fk_demande_departement` FOREIGN KEY (`departement_id`) REFERENCES `departements`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `demandes_paiement` ADD CONSTRAINT `fk_demande_direction` FOREIGN KEY (`direction_id`) REFERENCES `directions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `demandes_paiement` ADD CONSTRAINT `fk_demande_service` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `departements` ADD CONSTRAINT `fk_departement_direction` FOREIGN KEY (`direction_id`) REFERENCES `directions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `fk_docs_demande` FOREIGN KEY (`demande_id`) REFERENCES `demandes_paiement`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `fk_docs_paiement` FOREIGN KEY (`paiement_id`) REFERENCES `paiements`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `fk_docs_reception` FOREIGN KEY (`reception_id`) REFERENCES `receptions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `fk_docs_upload_by` FOREIGN KEY (`upload_by_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `fk_notification_demande` FOREIGN KEY (`demande_id`) REFERENCES `demandes_paiement`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `fk_notification_user` FOREIGN KEY (`user_id`) REFERENCES `utilisateurs`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `paiements` ADD CONSTRAINT `fk_paiement_comp` FOREIGN KEY (`comptable_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `paiements` ADD CONSTRAINT `fk_paiement_demande` FOREIGN KEY (`demande_id`) REFERENCES `demandes_paiement`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `receptions` ADD CONSTRAINT `fk_reception_demande` FOREIGN KEY (`demande_id`) REFERENCES `demandes_paiement`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `receptions` ADD CONSTRAINT `fk_reception_recu_par` FOREIGN KEY (`recu_par_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `receptions` ADD CONSTRAINT `fk_reception_visa_daf` FOREIGN KEY (`visa_daf_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `receptions` ADD CONSTRAINT `fk_reception_visa_directeur` FOREIGN KEY (`visa_directeur_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `services` ADD CONSTRAINT `fk_service_departement` FOREIGN KEY (`departement_id`) REFERENCES `departements`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `fk_user_roles_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `fk_user_roles_user` FOREIGN KEY (`user_id`) REFERENCES `utilisateurs`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `validation_steps` ADD CONSTRAINT `fk_step_demande` FOREIGN KEY (`demande_id`) REFERENCES `demandes_paiement`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `validation_steps` ADD CONSTRAINT `fk_step_validated_by` FOREIGN KEY (`validated_by_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `validation_steps` ADD CONSTRAINT `fk_step_validator` FOREIGN KEY (`validator_id`) REFERENCES `agents`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
