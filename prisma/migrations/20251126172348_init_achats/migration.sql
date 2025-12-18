-- CreateTable
CREATE TABLE `agents` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `matricule` VARCHAR(50) NULL,
    `nom` VARCHAR(100) NOT NULL,
    `prenom` VARCHAR(100) NOT NULL,
    `direction_id` INTEGER UNSIGNED NULL,
    `departement_id` INTEGER UNSIGNED NULL,
    `service_id` INTEGER UNSIGNED NULL,
    `manager_id` INTEGER UNSIGNED NULL,
    `role_id` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `agents_uuid_key`(`uuid`),
    UNIQUE INDEX `matricule`(`matricule`),
    INDEX `fk_agent_departement`(`departement_id`),
    INDEX `fk_agent_direction`(`direction_id`),
    INDEX `fk_agent_manager`(`manager_id`),
    INDEX `fk_agent_role`(`role_id`),
    INDEX `fk_agent_service`(`service_id`),
    INDEX `fk_agent_user`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `user_id` INTEGER UNSIGNED NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` INTEGER UNSIGNED NOT NULL,
    `action` VARCHAR(50) NOT NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `audit_logs_uuid_key`(`uuid`),
    INDEX `fk_audit_user`(`user_id`),
    INDEX `idx_audit_entity`(`entity_type`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `conditions_paiement` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `demande_id` INTEGER UNSIGNED NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `type_echeance` VARCHAR(50) NOT NULL,
    `pourcentage` DECIMAL(5, 2) NULL,
    `montant_prevu` DECIMAL(18, 2) NULL,
    `date_echeance` DATE NULL,
    `condition_texte` VARCHAR(255) NULL,
    `statut` VARCHAR(30) NOT NULL DEFAULT 'prevu',
    `paiement_id` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `conditions_paiement_uuid_key`(`uuid`),
    INDEX `fk_cond_paiement_paiement`(`paiement_id`),
    INDEX `idx_cond_paiement_demande`(`demande_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `delegations` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `principal_id` INTEGER UNSIGNED NOT NULL,
    `delegate_id` INTEGER UNSIGNED NOT NULL,
    `role_name` VARCHAR(50) NOT NULL,
    `scope` VARCHAR(100) NULL,
    `start_at` DATETIME(0) NOT NULL,
    `end_at` DATETIME(0) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `created_by_id` INTEGER UNSIGNED NOT NULL,

    UNIQUE INDEX `delegations_uuid_key`(`uuid`),
    INDEX `fk_delegation_creator`(`created_by_id`),
    INDEX `fk_delegation_delegate`(`delegate_id`),
    INDEX `fk_delegation_principal`(`principal_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `demandes_paiement` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `motif` VARCHAR(255) NOT NULL,
    `montant` DECIMAL(18, 2) NOT NULL,
    `beneficiaire` VARCHAR(255) NOT NULL,
    `remarque` TEXT NULL,
    `demandeur_id` INTEGER UNSIGNED NOT NULL,
    `direction_id` INTEGER UNSIGNED NULL,
    `departement_id` INTEGER UNSIGNED NULL,
    `service_id` INTEGER UNSIGNED NULL,
    `statut` VARCHAR(50) NOT NULL DEFAULT 'draft',
    `budget_prevu` BOOLEAN NULL,
    `budget_disponible` BOOLEAN NULL,
    `paiement_immediat` BOOLEAN NULL,
    `ajournee` BOOLEAN NOT NULL DEFAULT false,
    `ajournee_le` DATETIME(0) NULL,
    `ajournee_par_id` INTEGER UNSIGNED NULL,
    `prochaine_revue_le` DATETIME(0) NULL,
    `devise` VARCHAR(10) NULL,
    `taux_change` DECIMAL(18, 6) NULL,
    `montant_base` DECIMAL(18, 2) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `demandes_paiement_uuid_key`(`uuid`),
    INDEX `fk_demande_ajournee_par`(`ajournee_par_id`),
    INDEX `fk_demande_demandeur`(`demandeur_id`),
    INDEX `fk_demande_departement`(`departement_id`),
    INDEX `fk_demande_service`(`service_id`),
    INDEX `idx_demande_direction`(`direction_id`, `departement_id`),
    INDEX `idx_demande_statut`(`statut`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departements` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `direction_id` INTEGER UNSIGNED NOT NULL,
    `nom` VARCHAR(150) NOT NULL,
    `code` VARCHAR(50) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `departements_uuid_key`(`uuid`),
    UNIQUE INDEX `code`(`code`),
    INDEX `fk_departement_direction`(`direction_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `directions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `nom` VARCHAR(150) NOT NULL,
    `code` VARCHAR(50) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `directions_uuid_key`(`uuid`),
    UNIQUE INDEX `code`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documents` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `demande_id` INTEGER UNSIGNED NULL,
    `reception_id` INTEGER UNSIGNED NULL,
    `paiement_id` INTEGER UNSIGNED NULL,
    `type_document` VARCHAR(50) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `nom_fichier` VARCHAR(255) NOT NULL,
    `format` VARCHAR(20) NULL,
    `taille` BIGINT NULL,
    `upload_by_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `documents_uuid_key`(`uuid`),
    INDEX `fk_docs_upload_by`(`upload_by_id`),
    INDEX `idx_docs_demande`(`demande_id`),
    INDEX `idx_docs_paiement`(`paiement_id`),
    INDEX `idx_docs_reception`(`reception_id`),
    INDEX `idx_docs_type`(`type_document`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `user_id` INTEGER UNSIGNED NOT NULL,
    `type` VARCHAR(100) NOT NULL,
    `demande_id` INTEGER UNSIGNED NULL,
    `message` TEXT NOT NULL,
    `sent_by_email` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `read_at` DATETIME(0) NULL,

    UNIQUE INDEX `notifications_uuid_key`(`uuid`),
    INDEX `idx_notif_demande`(`demande_id`),
    INDEX `idx_notif_user`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `paiements` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `demande_id` INTEGER UNSIGNED NOT NULL,
    `type_paiement` VARCHAR(50) NOT NULL,
    `montant` DECIMAL(18, 2) NOT NULL,
    `date_paiement` DATETIME(0) NOT NULL,
    `moyen_paiement` VARCHAR(50) NOT NULL,
    `reference_piece` VARCHAR(100) NULL,
    `compte_debite` VARCHAR(100) NULL,
    `commentaire` TEXT NULL,
    `comptable_id` INTEGER UNSIGNED NOT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `paiements_uuid_key`(`uuid`),
    INDEX `fk_paiement_comp`(`comptable_id`),
    INDEX `idx_paiement_demande`(`demande_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `receptions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `demande_id` INTEGER UNSIGNED NOT NULL,
    `bon_commande_id` INTEGER UNSIGNED NULL,
    `fournisseur` VARCHAR(255) NOT NULL,
    `description` VARCHAR(500) NOT NULL,
    `reference_facture` VARCHAR(100) NULL,
    `montant` DECIMAL(18, 2) NULL,
    `date_reception` DATE NOT NULL,
    `conforme` BOOLEAN NOT NULL,
    `observations` TEXT NULL,
    `recu_par_id` INTEGER UNSIGNED NOT NULL,
    `visa_directeur_id` INTEGER UNSIGNED NULL,
    `visa_daf_id` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `receptions_uuid_key`(`uuid`),
    INDEX `fk_reception_recu_par`(`recu_par_id`),
    INDEX `fk_reception_visa_daf`(`visa_daf_id`),
    INDEX `fk_reception_visa_directeur`(`visa_directeur_id`),
    INDEX `idx_receptions_demande`(`demande_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `name` VARCHAR(50) NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `roles_uuid_key`(`uuid`),
    UNIQUE INDEX `name`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `services` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `departement_id` INTEGER UNSIGNED NOT NULL,
    `nom` VARCHAR(150) NOT NULL,
    `code` VARCHAR(50) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `services_uuid_key`(`uuid`),
    UNIQUE INDEX `code`(`code`),
    INDEX `fk_service_departement`(`departement_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `role_id` INTEGER UNSIGNED NOT NULL,
    `uuid` CHAR(36) NOT NULL,

    UNIQUE INDEX `user_roles_uuid_key`(`uuid`),
    INDEX `fk_user_roles_role`(`role_id`),
    PRIMARY KEY (`user_id`, `role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `utilisateurs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `nom` VARCHAR(100) NOT NULL,
    `prenom` VARCHAR(100) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `deleted_at` DATETIME(0) NULL,

    UNIQUE INDEX `utilisateurs_uuid_key`(`uuid`),
    UNIQUE INDEX `email`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `validation_steps` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL,
    `demande_id` INTEGER UNSIGNED NOT NULL,
    `level` TINYINT UNSIGNED NOT NULL,
    `role_name` VARCHAR(50) NOT NULL,
    `validator_id` INTEGER UNSIGNED NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'en_attente',
    `validated_by_id` INTEGER UNSIGNED NULL,
    `validated_at` DATETIME(0) NULL,
    `commentaire` TEXT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `validation_steps_uuid_key`(`uuid`),
    INDEX `fk_step_validated_by`(`validated_by_id`),
    INDEX `fk_step_validator`(`validator_id`),
    INDEX `idx_validation_steps_demande`(`demande_id`),
    INDEX `idx_validation_steps_level`(`demande_id`, `level`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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
