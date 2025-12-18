// Import des modules nécessaires
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import path from "path";
import { fileURLToPath } from "url";


// Configuration de l'environnement
dotenv.config();

// Initialisation de l'application Express
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors(
    
));
app.use(morgan('dev'));
app.use(helmet());

// Initialisation de Prisma
const prisma = new PrismaClient();

// Configuration de la base de données Prisma
const setupDatabase = async () => {
    try {
        await prisma.$connect();
        console.log('Connexion à la base de données réussie.');
    } catch (error) {
        console.error('Erreur de connexion à la base de données:', error);
        process.exit(1);
    }
};
setupDatabase();

// Importation des routes
import authRoutes from './routes/auth/auth.routes.js';
import agentsRouter from './routes/agents/agents.routes.js';
import hierarchyRouter from './routes/hierarchy/hierarchy.routes.js';
import demandesPaiementRouter from "./routes/demandes_paiement/demandes_paiement.routes.js";
import conditionsPaiementRouter from "./routes/conditions_paiements/conditions_paiements.routes.js";
import validationRouter from "./routes/validations/validations.routes.js";
import paiementsRouter from "./routes/paiements/paiements.routes.js";
import receptionsRouter from "./routes/receptions/receptions.routes.js";
import documentsRouter from "./routes/documents/documents.routes.js";
import delegationsRouter from "./routes/delegations/delegations.routes.js"


// Routes pour les agents
app.use("/api/agents", agentsRouter);

// Utilisation des routes
app.use('/api/auth', authRoutes);

// Hierarchie des routes
app.use("/api/hierarchy", hierarchyRouter);

// Routes pour les demandes
app.use("/api/demandes", demandesPaiementRouter);

// Routes pour les conditions de paiement
app.use("/api/conditions-paiement", conditionsPaiementRouter);

// Routes pour les validations
app.use("/api/validation", validationRouter);

// Routes pour les paiements
app.use("/api/paiements", paiementsRouter);

// Routes pour les receptions
app.use("/api/receptions", receptionsRouter);

// Routes pour les documents

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/documents", documentsRouter);



// Routes pour les délégations
app.use("/api/delegations", delegationsRouter)


// Définition des routes
app.get('/', (req, res) => {
    res.send('Bienvenue sur l\'API GP Achats Backend');
});




export default app;